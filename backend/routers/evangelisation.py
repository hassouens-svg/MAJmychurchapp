"""Evangelisation routes (old + new)"""
from fastapi import APIRouter, HTTPException, Depends, status, Body, Request, Header, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from utils.database import db
from utils.auth import get_current_user, is_super_admin, is_superviseur, hash_password, verify_password, create_access_token, security
import uuid
from uuid import uuid4
import urllib.parse
import logging

logger = logging.getLogger(__name__)

from utils.static_data import STATIC_BERGERIES_DISCIPLES

router = APIRouter()

# ============================================
# DATABASE EXPLORER ENDPOINTS (Super Admin Only)
# ============================================

@router.get("/admin/database/stats")
async def get_database_stats(current_user: dict = Depends(get_current_user)):
    """Obtenir les statistiques de toutes les collections"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    
    stats = {
        "visitors": await db.visitors.count_documents({"deleted": {"$ne": True}}),
        "users": await db.users.count_documents({}),
        "bergeries": await db.bergeries.count_documents({}),
        "evangelisation_v2": await db.evangelisation_v2.count_documents({}),
        "stars": await db.stars.count_documents({}),
        "kpi_discipolat": await db.kpi_discipolat.count_documents({}),
        "familles_impact": await db.familles_impact.count_documents({}),
        "cities": await db.cities.count_documents({}),
    }
    return stats

@router.get("/admin/database/collections/list")
async def list_all_collections(current_user: dict = Depends(get_current_user)):
    """Lister toutes les collections de la base de données avec leurs stats"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    
    try:
        collections = await db.list_collection_names()
        result = []
        for coll_name in sorted(collections):
            count = await db[coll_name].count_documents({})
            result.append({
                "name": coll_name,
                "count": count
            })
        return {"collections": result, "total": len(result)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur: {str(e)}")

@router.get("/admin/database/{collection}")
async def get_collection_data(
    collection: str,
    limit: int = 500,
    skip: int = 0,
    current_user: dict = Depends(get_current_user)
):
    """Obtenir les données d'une collection - TOUTES les collections sont accessibles"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    
    try:
        # Vérifier que la collection existe
        existing_collections = await db.list_collection_names()
        if collection not in existing_collections:
            raise HTTPException(status_code=404, detail=f"Collection '{collection}' non trouvée. Collections disponibles: {existing_collections}")
        
        coll = db[collection]
        
        # Build query based on collection
        query = {}
        if collection == "visitors":
            query = {"deleted": {"$ne": True}}
        
        # Get data - try to sort by created_at if exists, otherwise no sort
        try:
            data = await coll.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
        except Exception:
            data = await coll.find(query, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
        
        count = await coll.count_documents(query)
        
        return {
            "collection": collection,
            "count": count,
            "data": data,
            "limit": limit,
            "skip": skip
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur: {str(e)}")

@router.post("/admin/bergerie/sync-visitors")
async def sync_bergerie_visitors(
    bergerie_month: str,
    target_assigned_month: str = None,
    current_user: dict = Depends(get_current_user)
):
    """
    Synchroniser les visiteurs d'une bergerie - corrige le assigned_month
    bergerie_month: Le mois de la bergerie (ex: "09" ou "2024-09")
    target_assigned_month: Le mois cible pour les visiteurs (ex: "2024-09")
    """
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Super admin ou pasteur uniquement")
    
    city = current_user.get("city", "Dijon")
    
    # Normalize bergerie_month
    if len(bergerie_month) == 2:
        month_num = bergerie_month
    else:
        month_num = bergerie_month.split("-")[-1] if "-" in bergerie_month else bergerie_month
    
    # If no target specified, use current year with the month
    if not target_assigned_month:
        from datetime import datetime
        current_year = datetime.now().year
        target_assigned_month = f"{current_year}-{month_num.zfill(2)}"
    
    # Find visitors that should belong to this bergerie but have wrong assigned_month
    # Get all visitors in the city that don't match this month pattern
    wrong_month_visitors = await db.visitors.find({
        "city": city,
        "assigned_month": {"$not": {"$regex": f"-{month_num.zfill(2)}$"}},
        "deleted": {"$ne": True}
    }, {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "assigned_month": 1}).to_list(1000)
    
    # Get visitors that already have the correct month
    correct_month_visitors = await db.visitors.find({
        "city": city,
        "assigned_month": {"$regex": f"-{month_num.zfill(2)}$"},
        "deleted": {"$ne": True}
    }, {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "assigned_month": 1}).to_list(1000)
    
    return {
        "bergerie_month": bergerie_month,
        "target_assigned_month": target_assigned_month,
        "city": city,
        "correct_month_count": len(correct_month_visitors),
        "wrong_month_count": len(wrong_month_visitors),
        "correct_month_visitors": correct_month_visitors[:20],
        "wrong_month_visitors": wrong_month_visitors[:20],
        "message": f"Utilisez POST /api/admin/bergerie/fix-visitors pour corriger les {len(wrong_month_visitors)} visiteurs avec le mauvais mois"
    }

@router.post("/admin/bergerie/fix-visitors")
async def fix_bergerie_visitors(
    visitor_ids: List[str],
    target_assigned_month: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Corriger le assigned_month de visiteurs spécifiques
    """
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Super admin ou pasteur uniquement")
    
    if not visitor_ids:
        raise HTTPException(status_code=400, detail="Aucun visiteur sélectionné")
    
    # Validate target_assigned_month format
    if not target_assigned_month or "-" not in target_assigned_month:
        raise HTTPException(status_code=400, detail="target_assigned_month doit être au format YYYY-MM")
    
    result = await db.visitors.update_many(
        {"id": {"$in": visitor_ids}},
        {"$set": {"assigned_month": target_assigned_month}}
    )
    
    return {
        "message": f"{result.modified_count} visiteurs mis à jour",
        "target_assigned_month": target_assigned_month,
        "modified_count": result.modified_count
    }

@router.post("/admin/bergerie/fix-all")
async def fix_all_bergerie_visitors(
    ville: str,
    bergerie_month: str,
    target_year: Optional[int] = None,
    current_user: dict = Depends(get_current_user)
):
    """
    🔧 CORRECTION AUTOMATIQUE - Corrige TOUS les visiteurs d'une bergerie en un seul clic.
    
    - ville: La ville (ex: "Dijon")
    - bergerie_month: Le mois de la bergerie (ex: "09" pour septembre)
    - target_year: L'année cible (par défaut: année courante)
    
    Cette fonction:
    1. Trouve tous les visiteurs de la ville qui n'ont pas le bon assigned_month
    2. Les corrige tous automatiquement vers le format YYYY-MM correct
    
    Accessible aux: super_admin, pasteur, referent, responsable_promo
    """
    # Autoriser les bergers (referent, responsable_promo) à corriger leurs propres visiteurs
    allowed_roles = ["super_admin", "pasteur", "referent", "responsable_promo"]
    if current_user["role"] not in allowed_roles:
        raise HTTPException(status_code=403, detail=f"Accès réservé aux rôles: {', '.join(allowed_roles)}")
    
    # Pour les referent/responsable_promo, vérifier qu'ils corrigent leur propre mois
    if current_user["role"] in ["referent", "responsable_promo"]:
        user_month = current_user.get("assigned_month", "")
        if bergerie_month not in user_month and f"-{bergerie_month}" not in user_month:
            raise HTTPException(status_code=403, detail="Vous ne pouvez corriger que les visiteurs de votre bergerie")
    
    # Each visitor goes back to the promo of their visit date (never force a whole city into one month)
    from routers.admin_data import fix_promo_months
    result = await fix_promo_months(ville)
    return {
        "status": "success" if result["total_corriges"] else "nothing_to_fix",
        "message": f"✅ {result['total_corriges']} visiteurs replacés dans la promo de leur date de visite" if result["total_corriges"] else "Aucun visiteur à corriger.",
        "ville": ville,
        "fixed_count": result["total_corriges"],
        "fixed_visitors": result["details"][:20],
    }

@router.get("/fi/stats/pasteur")
async def get_stats_pasteur(
    annee: Optional[int] = None,
    mois: Optional[int] = None,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["pasteur", "super_admin"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Only for pasteur or super_admin")
    
    # Get all cities
    cities = await db.cities.find({}, {"_id": 0}).to_list(length=None)
    
    stats_by_city = []
    for city in cities:
        ville = city["name"]
        
        # Get stats for this city
        secteurs = await db.secteurs.find({"ville": ville}, {"_id": 0}).to_list(length=None)
        fis = await db.familles_impact.find({"ville": ville}, {"_id": 0}).to_list(length=None)
        
        fi_ids = [fi["id"] for fi in fis]
        membres = await db.membres_fi.find({"fi_id": {"$in": fi_ids}}, {"_id": 0}).to_list(length=None)
        
        # Build date filters for année/mois FIRST
        date_filter_start = None
        date_filter_end = None
        if annee and mois:
            date_filter_start = f"{annee}-{str(mois).zfill(2)}-01"
            if mois == 12:
                date_filter_end = f"{annee + 1}-01-01"
            else:
                date_filter_end = f"{annee}-{str(mois + 1).zfill(2)}-01"
        elif annee:
            date_filter_start = f"{annee}-01-01"
            date_filter_end = f"{annee + 1}-01-01"
        
        # Get visitors (Personnes Reçues) - FILTERED by année/mois if provided
        visitor_query = {"city": ville}
        
        # Only apply date filter if both annee and mois are provided (specific month)
        # Otherwise, load all visitors for the city
        if annee and mois and date_filter_start and date_filter_end:
            # Try to filter by assigned_month first (format: "2025-11")
            visitor_query["$or"] = [
                {"assigned_month": f"{annee}-{str(mois).zfill(2)}"},
                {"assigned_month": {"$regex": f"^{annee}-{str(mois).zfill(2)}"}},
                # Fallback: check if assigned_month contains the year-month pattern
                {"assigned_month": {"$regex": f"{annee}-{str(mois).zfill(2)}"}}
            ]
        elif annee and date_filter_start and date_filter_end:
            # Filter by year only
            visitor_query["$or"] = [
                {"assigned_month": {"$regex": f"^{annee}-"}},
                {"assigned_month": {"$regex": f"{annee}"}}
            ]
        
        visitors = await db.visitors.find(visitor_query, {"_id": 0}).to_list(length=None)
        
        # Count by status using "types" field (not "statut")
        total_visitors = len(visitors)
        de_passage_count = len([v for v in visitors if "De Passage" in v.get("types", [])])
        resident_count = len([v for v in visitors if "De Passage" not in v.get("types", [])])
        na_count = total_visitors  # ALL visitors are NA
        nc_count = len([v for v in visitors if "Nouveau Converti" in v.get("types", [])])
        
        # Promotions fidelisation - Calculate from presences_dimanche and presences_jeudi
        # This is the SAME calculation as Promotion dashboard (fidélisation générale)
        # FILTERED by date if provided
        total_presences_dimanche = 0
        total_presences_jeudi = 0
        for visitor in visitors:
            presences_dim = visitor.get("presences_dimanche", [])
            presences_jeu = visitor.get("presences_jeudi", [])
            
            # Filter presences by date if année/mois are provided
            if date_filter_start and date_filter_end:
                presences_dim = [p for p in presences_dim if date_filter_start <= p.get("date", "") < date_filter_end]
                presences_jeu = [p for p in presences_jeu if date_filter_start <= p.get("date", "") < date_filter_end]
            
            total_presences_dimanche += len([p for p in presences_dim if p.get("present")])
            total_presences_jeudi += len([p for p in presences_jeu if p.get("present")])
        
        # Calculate number of sundays and thursdays in the period
        if annee and mois:
            import calendar
            num_days = calendar.monthrange(annee, mois)[1]
            num_sundays = sum(1 for day in range(1, num_days + 1) if datetime(annee, mois, day).weekday() == 6)
            num_thursdays = sum(1 for day in range(1, num_days + 1) if datetime(annee, mois, day).weekday() == 3)
        else:
            num_sundays = 4
            num_thursdays = 4
        
        expected_dimanche = total_visitors * num_sundays if total_visitors > 0 else 0
        expected_jeudi = total_visitors * num_thursdays if total_visitors > 0 else 0
        
        taux_dimanche = (total_presences_dimanche / expected_dimanche) if expected_dimanche > 0 else 0
        taux_jeudi = (total_presences_jeudi / expected_jeudi) if expected_jeudi > 0 else 0
        promos_fidelisation = ((taux_dimanche * 2) + (taux_jeudi * 1)) / 2 * 100
        
        # Cultes stats - Use culte_stats collection (not cultes) - FILTERED by année/mois
        culte_query = {"ville": ville}
        if date_filter_start and date_filter_end:
            # Support multiple date formats: string or datetime
            culte_query["$or"] = [
                {"date": {"$gte": date_filter_start, "$lt": date_filter_end}},
                # Also check if date field is datetime object
                {"date": {"$gte": datetime.fromisoformat(date_filter_start.replace('Z', '+00:00')) if isinstance(date_filter_start, str) else date_filter_start,
                          "$lt": datetime.fromisoformat(date_filter_end.replace('Z', '+00:00')) if isinstance(date_filter_end, str) else date_filter_end}}
            ]
        
        cultes = await db.culte_stats.find(culte_query, {"_id": 0}).to_list(length=None)
        total_adultes = sum([c.get("nombre_adultes", 0) for c in cultes])
        total_enfants = sum([c.get("nombre_enfants", 0) for c in cultes])
        total_stars = sum([c.get("nombre_stars", 0) for c in cultes])
        total_services = len(cultes)
        
        moy_adultes = round(total_adultes / total_services, 1) if total_services > 0 else 0
        moy_enfants = round(total_enfants / total_services, 1) if total_services > 0 else 0
        moy_stars = round(total_stars / total_services, 1) if total_services > 0 else 0
        
        # Cultes fidelisation (same as promotions fidelisation)
        cultes_fidelisation = round(promos_fidelisation, 2)
        
        # Fidelisation Familles d'Impact - FILTERED by année/mois
        membre_ids = [m["id"] for m in membres]
        presences_fi_query = {"membre_fi_id": {"$in": membre_ids}}
        if date_filter_start and date_filter_end:
            presences_fi_query["date"] = {"$gte": date_filter_start, "$lt": date_filter_end}
        
        presences_fi = await db.presences_fi.find(presences_fi_query, {"_id": 0}).to_list(length=None)
        
        unique_jeudis_fi = len(set([p["date"] for p in presences_fi]))
        total_presences_fi = sum([1 for p in presences_fi if p["present"]])
        max_possible_fi = len(membres) * unique_jeudis_fi if unique_jeudis_fi > 0 else 0
        fidelisation_fi = (total_presences_fi / max_possible_fi * 100) if max_possible_fi > 0 else 0
        
        # Dynamique d'Évangélisation stats - FILTERED by année/mois
        evangel_query = {"ville": ville}
        if date_filter_start and date_filter_end:
            evangel_query["date"] = {"$gte": date_filter_start, "$lt": date_filter_end}
        
        # Get all evangelisation data for the city with filters
        all_evangel = await db.evangelisation.find(evangel_query, {"_id": 0}).to_list(length=None)
        
        # Separate by type
        evangel_eglise = [e for e in all_evangel if e.get("eglise") or e.get("type") == "eglise"]
        evangel_fi = [e for e in all_evangel if e.get("familles_impact") or e.get("type") == "familles_impact"]
        
        # Aggregate evangelisation data for eglise
        evangel_eglise_totals = {
            "gagneurs_ame": sum([e.get("eglise", {}).get("nombre_gagneurs_ame", 0) for e in evangel_eglise]),
            "personnes_receptives": sum([e.get("eglise", {}).get("nombre_personnes_receptives", 0) for e in evangel_eglise]),
            "priere_salut": sum([e.get("eglise", {}).get("nombre_priere_salut", 0) for e in evangel_eglise]),
            "contacts_pris": sum([e.get("eglise", {}).get("nombre_contacts_pris", 0) for e in evangel_eglise]),
            "ames_invitees": sum([e.get("eglise", {}).get("nombre_ames_invitees", 0) for e in evangel_eglise]),
            "miracles": sum([e.get("eglise", {}).get("nombre_miracles", 0) for e in evangel_eglise])
        }
        
        # Aggregate evangelisation data for familles impact
        evangel_fi_totals = {
            "gagneurs_ame": sum([e.get("familles_impact", {}).get("nombre_gagneurs_ame", 0) for e in evangel_fi]),
            "personnes_receptives": sum([e.get("familles_impact", {}).get("nombre_personnes_receptives", 0) for e in evangel_fi]),
            "priere_salut": sum([e.get("familles_impact", {}).get("nombre_priere_salut", 0) for e in evangel_fi]),
            "contacts_pris": sum([e.get("familles_impact", {}).get("nombre_contacts_pris", 0) for e in evangel_fi]),
            "ames_invitees": sum([e.get("familles_impact", {}).get("nombre_ames_invitees", 0) for e in evangel_fi]),
            "miracles": sum([e.get("familles_impact", {}).get("nombre_miracles", 0) for e in evangel_fi])
        }
        
        stats_by_city.append({
            "ville": ville,
            "nombre_secteurs": len(secteurs),
            "nombre_fi": len(fis),
            "nombre_membres": len(membres),
            "promotions": {
                "total_personnes": total_visitors,
                "de_passage": de_passage_count,
                "resident": resident_count,
                "na": na_count,
                "nc": nc_count,
                "fidelisation": round(promos_fidelisation, 2)
            },
            "familles_impact": {
                "secteurs": len(secteurs),
                "familles": len(fis),
                "membres": len(membres),
                "fidelisation": round(fidelisation_fi, 2)
            },
            "cultes": {
                "moy_adultes": moy_adultes,
                "moy_enfants": moy_enfants,
                "moy_stars": moy_stars,
                "total_services": total_services
            },
            "evangelisation": {
                "eglise": evangel_eglise_totals,
                "familles_impact": evangel_fi_totals
            }
        })
    
    return {
        "stats_by_city": stats_by_city
    }


# ==================== EVANGELISATION ENDPOINTS (NOUVEAU SYSTÈME) ====================

@router.get("/evangelisation/public/cities")
async def get_evangelisation_cities():
    """Liste des villes pour l'évangélisation - Endpoint public"""
    cities = await db.cities.find({}, {"_id": 0, "id": 1, "name": 1, "country": 1}).to_list(1000)
    return cities

@router.get("/evangelisation/public/bergeries/{ville}")
async def get_bergeries_for_evangelisation(ville: str, type_bergerie: Optional[str] = None):
    """Liste des bergeries par ville et type - Endpoint public"""
    bergeries_result = []
    
    # Bergeries Promotion (mois) - les 12 mois de l'année
    if not type_bergerie or type_bergerie == "promotion":
        mois_noms = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", 
                     "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"]
        for idx, mois in enumerate(mois_noms):
            bergeries_result.append({
                "id": f"{str(idx+1).zfill(2)}",  # "01", "02", etc.
                "nom": f"Bergerie {mois}",
                "type": "promotion"
            })
    
    # Familles de Disciple (ex Groupes de Disciples) - combinaison STATIC + DB
    if not type_bergerie or type_bergerie == "groupe_disciple":
        # Récupérer depuis la DB
        db_bergeries = await db.bergeries_disciples.find({}, {"_id": 0}).to_list(500)
        
        # Récupérer la liste des bergeries supprimées
        deleted_ids_cursor = await db.deleted_bergeries_disciples.find({}, {"bergerie_id": 1}).to_list(500)
        deleted_ids = {d["bergerie_id"] for d in deleted_ids_cursor}
        
        # Créer un set des IDs existants dans la DB
        existing_ids = {b["id"] for b in db_bergeries}
        
        # Combiner DB + STATIC (en excluant les supprimées)
        all_bergeries = list(db_bergeries)
        for static in STATIC_BERGERIES_DISCIPLES:
            if static["id"] not in existing_ids and static["id"] not in deleted_ids:
                all_bergeries.append(static)
        
        # Filtrer par ville et ajouter au résultat
        for b in all_bergeries:
            bergerie_ville = b.get("ville", "")
            if bergerie_ville.lower() == ville.lower():
                bergeries_result.append({
                    "id": b.get("id"),
                    "nom": b.get("nom", "Sans nom"),
                    "type": "groupe_disciple",
                    "responsable": b.get("responsable", "")
                })
    
    return bergeries_result

@router.get("/evangelisation/public/familles/{ville}")
async def get_familles_for_evangelisation(ville: str):
    """Liste des familles d'impact par ville - Endpoint public"""
    familles = await db.familles_impact.find(
        {"ville": ville},
        {"_id": 0, "id": 1, "nom": 1}
    ).to_list(500)
    
    return familles

@router.post("/evangelisation/public/submit")
async def submit_evangelisation_public(data: dict):
    """Soumettre des données d'évangélisation - Endpoint public (lien de remontées)"""
    
    # Créer l'enregistrement
    submission = {
        "id": str(uuid.uuid4()),
        "ville": data.get("ville", ""),
        "type_evangelisation": data.get("type_evangelisation", "eglise"),
        "type_bergerie": data.get("type_bergerie"),
        "bergerie_id": data.get("bergerie_id"),
        "bergerie_nom": data.get("bergerie_nom"),
        "famille_impact_id": data.get("famille_impact_id"),
        "famille_impact_nom": data.get("famille_impact_nom"),
        "date_evangelisation": data.get("date_evangelisation", datetime.now(timezone.utc).strftime("%Y-%m-%d")),
        "nombre_gagneurs_ames": int(data.get("nombre_gagneurs_ames", 0)),
        "nombre_personnes_evangelisees": int(data.get("nombre_personnes_evangelisees", 0)),
        "nombre_personnes_receptifs": int(data.get("nombre_personnes_receptifs", 0)),
        "nombre_prieres_salut": int(data.get("nombre_prieres_salut", 0)),
        "nombre_guerisons": int(data.get("nombre_guerisons", 0)),
        # Rétrocompatibilité
        "nombre_nouvelles_naissances": int(data.get("nombre_prieres_salut", data.get("nombre_nouvelles_naissances", 0))),
        "personnes": data.get("personnes", []),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "lien_public"
    }
    
    await db.evangelisation_v2.insert_one(submission)
    
    # INTÉGRATION REPRODUCTION: Si c'est une évangélisation pour une bergerie, 
    # ajouter les personnes touchées dans la section Reproduction
    if submission["type_evangelisation"] == "bergerie" and submission.get("bergerie_id"):
        bergerie_id = submission["bergerie_id"]
        type_bergerie = submission.get("type_bergerie", "")
        ville = submission["ville"]
        date_ev = submission["date_evangelisation"]
        personnes = submission.get("personnes", [])
        bergerie_nom = submission.get("bergerie_nom", "")
        
        # Pour chaque personne évangélisée, créer un contact
        for personne in personnes:
            contact_data = {
                "id": str(uuid.uuid4()),
                "bergerie_id": bergerie_id,  # ID de la bergerie (groupe de disciple ou promotion)
                "bergerie_type": type_bergerie,  # "groupe_disciple" ou "promotion"
                "bergerie_nom": bergerie_nom,
                "ville": ville,
                "nom": personne.get("nom", ""),
                "prenom": personne.get("prenom", ""),
                "telephone": personne.get("contact", ""),
                "date_contact": date_ev,
                "type_contact": "Évangélisation",
                "priere_salut": personne.get("priere_salut", False),
                "commentaire": personne.get("commentaire", ""),
                "arrive_eglise": False,  # Nouveau champ pour marquer si arrivé à l'église
                "source": "remontees_evangelisation",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.bergerie_disciple_contacts.insert_one(contact_data)
    
    return {"message": "Données enregistrées avec succès", "id": submission["id"]}

@router.post("/evangelisation/submit")
async def submit_evangelisation(data: dict):
    """Soumettre des données d'évangélisation - Depuis l'interface (public aussi)"""
    
    submission = {
        "id": str(uuid.uuid4()),
        "ville": data.get("ville", ""),
        "type_evangelisation": data.get("type_evangelisation", "eglise"),
        "type_bergerie": data.get("type_bergerie"),
        "bergerie_id": data.get("bergerie_id"),
        "bergerie_nom": data.get("bergerie_nom"),
        "famille_disciple_id": data.get("famille_disciple_id"),
        "famille_disciple_nom": data.get("famille_disciple_nom"),
        "famille_impact_id": data.get("famille_impact_id"),
        "famille_impact_nom": data.get("famille_impact_nom"),
        "date_evangelisation": data.get("date_evangelisation", datetime.now(timezone.utc).strftime("%Y-%m-%d")),
        "nombre_gagneurs_ames": int(data.get("nombre_gagneurs_ames", 0)),
        "nombre_personnes_evangelisees": int(data.get("nombre_personnes_evangelisees", 0)),
        "nombre_personnes_receptifs": int(data.get("nombre_personnes_receptifs", 0)),
        "nombre_prieres_salut": int(data.get("nombre_prieres_salut", 0)),
        "nombre_guerisons": int(data.get("nombre_guerisons", 0)),
        # Rétrocompatibilité avec l'ancien champ
        "nombre_nouvelles_naissances": int(data.get("nombre_prieres_salut", data.get("nombre_nouvelles_naissances", 0))),
        "personnes": data.get("personnes", []),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "formulaire"
    }
    
    await db.evangelisation_v2.insert_one(submission)
    
    # INTÉGRATION REPRODUCTION: Si c'est une évangélisation pour une bergerie, 
    # ajouter les personnes touchées dans la section Reproduction (bergerie_contacts)
    if submission["type_evangelisation"] == "bergerie" and submission.get("bergerie_id"):
        bergerie_id = submission["bergerie_id"]
        ville = submission["ville"]
        date_ev = submission["date_evangelisation"]
        personnes = submission.get("personnes", [])
        
        # Déterminer le mois de la bergerie
        bergerie_month = "01"  # Default
        if not bergerie_id.startswith("bg-") and bergerie_id.isdigit():
            bergerie_month = bergerie_id.zfill(2)
        
        # Pour chaque personne évangélisée, créer un contact dans bergerie_contacts
        for personne in personnes:
            contact_data = {
                "id": str(uuid.uuid4()),
                "bergerie_month": bergerie_month,
                "ville": ville,
                "nom": personne.get("nom", ""),
                "prenom": personne.get("prenom", ""),
                "telephone": personne.get("contact", ""),
                "date_contact": date_ev,
                "type_contact": "Evangelisation",
                "precision_autres": None,
                "statut": "Prière de salut" if personne.get("priere_salut") else "Réceptif",
                "notes": f"Ajouté via formulaire évangélisation - Bergerie: {submission.get('bergerie_nom', '')}",
                "created_by": "evangelisation_auto",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.bergerie_contacts.insert_one(contact_data)
    
    return {"message": "Données enregistrées avec succès", "id": submission["id"]}

@router.get("/evangelisation/data/{ville}")
async def get_evangelisation_data(
    ville: str,
    type_evangelisation: Optional[str] = None,
    bergerie_id: Optional[str] = None,
    famille_impact_id: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None
):
    """Récupérer les données d'évangélisation - Endpoint public"""
    
    query = {"ville": ville}
    
    if type_evangelisation:
        query["type_evangelisation"] = type_evangelisation
    
    if bergerie_id:
        query["bergerie_id"] = bergerie_id
    
    if famille_impact_id:
        query["famille_impact_id"] = famille_impact_id
    
    if date_from:
        query["date_evangelisation"] = {"$gte": date_from}
    if date_to:
        if "date_evangelisation" in query:
            query["date_evangelisation"]["$lte"] = date_to
        else:
            query["date_evangelisation"] = {"$lte": date_to}
    
    records = await db.evangelisation_v2.find(query, {"_id": 0}).to_list(1000)
    return records

@router.get("/evangelisation/dashboard/{ville}")
async def get_evangelisation_dashboard(
    ville: str,
    periode: Optional[str] = "tout",  # Legacy: "semaine", "mois", "annee", "tout"
    annee: Optional[str] = None,  # Année spécifique: "2025", "2024", etc.
    mois: Optional[str] = None,   # Mois spécifique: "01" à "12"
    semaine: Optional[str] = None  # Semaine spécifique: "1" à "52"
):
    """Dashboard évangélisation avec KPIs - Endpoint public"""
    
    query = {"ville": ville}
    
    # Nouveaux filtres avancés (priorité sur l'ancien système)
    now = datetime.now(timezone.utc)
    
    if annee and annee != "all":
        # Filtrer par année
        date_from = f"{annee}-01-01"
        date_to = f"{annee}-12-31"
        query["date_evangelisation"] = {"$gte": date_from, "$lte": date_to}
        
        if mois and mois != "all":
            # Filtrer par mois spécifique
            days_in_month = 31 if mois in ["01", "03", "05", "07", "08", "10", "12"] else (30 if mois != "02" else 29)
            date_from = f"{annee}-{mois}-01"
            date_to = f"{annee}-{mois}-{days_in_month}"
            query["date_evangelisation"] = {"$gte": date_from, "$lte": date_to}
        
        if semaine and semaine != "all":
            # Filtrer par semaine spécifique (ISO week)
            try:
                week_num = int(semaine)
                year_int = int(annee)
                # Calculer le premier jour de la semaine ISO
                first_day_of_year = datetime(year_int, 1, 1)
                first_monday = first_day_of_year + timedelta(days=(7 - first_day_of_year.weekday()) % 7)
                if first_day_of_year.weekday() <= 3:  # Si 1er janvier est Lu-Je, c'est semaine 1
                    first_monday = first_day_of_year - timedelta(days=first_day_of_year.weekday())
                week_start = first_monday + timedelta(weeks=week_num - 1)
                week_end = week_start + timedelta(days=6)
                date_from = week_start.strftime("%Y-%m-%d")
                date_to = week_end.strftime("%Y-%m-%d")
                query["date_evangelisation"] = {"$gte": date_from, "$lte": date_to}
            except (ValueError, TypeError):
                pass
    elif periode != "tout":
        # Legacy filters
        if periode == "semaine":
            date_from = (now - timedelta(days=7)).strftime("%Y-%m-%d")
            query["date_evangelisation"] = {"$gte": date_from}
        elif periode == "mois":
            date_from = (now - timedelta(days=30)).strftime("%Y-%m-%d")
            query["date_evangelisation"] = {"$gte": date_from}
        elif periode == "annee":
            date_from = f"{now.year}-01-01"
            query["date_evangelisation"] = {"$gte": date_from}
    
    records = await db.evangelisation_v2.find(query, {"_id": 0}).to_list(5000)
    
    # Pour chaque enregistrement, compter le nombre de personnes connectées à l'église
    for record in records:
        bergerie_id = record.get("bergerie_id")
        date_ev = record.get("date_evangelisation")
        if bergerie_id and date_ev:
            # Compter les contacts arrivés à l'église pour cette évangélisation
            count_connectes = await db.bergerie_disciple_contacts.count_documents({
                "bergerie_id": bergerie_id,
                "date_contact": date_ev,
                "arrive_eglise": True
            })
            record["connectes_eglise"] = count_connectes
            
            # Compter le total de contacts créés pour cette évangélisation
            total_contacts = await db.bergerie_disciple_contacts.count_documents({
                "bergerie_id": bergerie_id,
                "date_contact": date_ev
            })
            record["total_contacts_crees"] = total_contacts
        else:
            record["connectes_eglise"] = 0
            record["total_contacts_crees"] = 0
    
    # Calculer les KPIs par type - Séparation Bergeries Promotion / Groupes Disciples
    stats = {
        "eglise": {
            "nombre_evangelisations": 0,
            "nombre_gagneurs_ames": 0,
            "nombre_personnes_evangelisees": 0,
            "nombre_nouvelles_naissances": 0,
            "total_personnes": 0,
            "prieres_salut": 0
        },
        "bergerie_promotion": {
            "nombre_evangelisations": 0,
            "nombre_gagneurs_ames": 0,
            "nombre_personnes_evangelisees": 0,
            "nombre_nouvelles_naissances": 0,
            "total_personnes": 0,
            "prieres_salut": 0
        },
        "bergerie_groupe": {
            "nombre_evangelisations": 0,
            "nombre_gagneurs_ames": 0,
            "nombre_personnes_evangelisees": 0,
            "nombre_nouvelles_naissances": 0,
            "total_personnes": 0,
            "prieres_salut": 0
        },
        "famille_impact": {
            "nombre_evangelisations": 0,
            "nombre_gagneurs_ames": 0,
            "nombre_personnes_evangelisees": 0,
            "nombre_nouvelles_naissances": 0,
            "total_personnes": 0,
            "prieres_salut": 0
        },
        "total": {
            "nombre_evangelisations": 0,
            "nombre_gagneurs_ames": 0,
            "nombre_personnes_evangelisees": 0,
            "nombre_nouvelles_naissances": 0,
            "total_personnes": 0,
            "prieres_salut": 0,
            "efficacite": 0
        }
    }
    
    for record in records:
        type_ev = record.get("type_evangelisation", "eglise")
        
        if type_ev == "eglise":
            target = stats["eglise"]
        elif type_ev == "bergerie":
            type_bergerie = record.get("type_bergerie", "promotion")
            if type_bergerie == "groupe_disciple":
                target = stats["bergerie_groupe"]
            else:
                target = stats["bergerie_promotion"]
        else:
            target = stats["famille_impact"]
        
        target["nombre_evangelisations"] += 1
        target["nombre_gagneurs_ames"] += record.get("nombre_gagneurs_ames", 0)
        target["nombre_personnes_evangelisees"] += record.get("nombre_personnes_evangelisees", 0)
        target["nombre_nouvelles_naissances"] += record.get("nombre_nouvelles_naissances", 0)
        
        personnes = record.get("personnes", [])
        target["total_personnes"] += len(personnes)
        target["prieres_salut"] += sum(1 for p in personnes if p.get("priere_salut", False))
        
        # Totaux globaux
        stats["total"]["nombre_evangelisations"] += 1
        stats["total"]["nombre_gagneurs_ames"] += record.get("nombre_gagneurs_ames", 0)
        stats["total"]["nombre_personnes_evangelisees"] += record.get("nombre_personnes_evangelisees", 0)
        stats["total"]["nombre_nouvelles_naissances"] += record.get("nombre_nouvelles_naissances", 0)
        stats["total"]["total_personnes"] += len(personnes)
        stats["total"]["prieres_salut"] += sum(1 for p in personnes if p.get("priere_salut", False))
    
    # Calculer efficacité
    if stats["total"]["nombre_gagneurs_ames"] > 0:
        stats["total"]["efficacite"] = round(
            (stats["total"]["nombre_nouvelles_naissances"] / stats["total"]["nombre_gagneurs_ames"]) * 100, 1
        )
    
    # Compter les personnes "connectées à l'église" depuis bergerie_disciple_contacts
    connectes_eglise = await db.bergerie_disciple_contacts.count_documents({
        "ville": ville,
        "arrive_eglise": True
    })
    
    # Ajouter aussi le comptage par bergerie_id si filtre appliqué
    stats["total"]["connectes_eglise"] = connectes_eglise
    
    return {
        "stats": stats,
        "records": records,
        "periode": periode,
        "connectes_eglise": connectes_eglise
    }

@router.delete("/evangelisation/record/{record_id}")
async def delete_evangelisation_record(record_id: str):
    """Supprimer un enregistrement d'évangélisation - Endpoint public"""
    result = await db.evangelisation_v2.delete_one({"id": record_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Enregistrement non trouvé")
    return {"message": "Enregistrement supprimé"}

@router.put("/evangelisation/record/{record_id}")
async def update_evangelisation_record(record_id: str, data: dict):
    """Modifier un enregistrement d'évangélisation"""
    try:
        # Vérifier que l'enregistrement existe
        existing = await db.evangelisation_v2.find_one({"id": record_id})
        if not existing:
            raise HTTPException(status_code=404, detail="Enregistrement non trouvé")
        
        # Mettre à jour les champs autorisés
        update_fields = {}
        allowed_fields = [
            "date_evangelisation", "nombre_gagneurs_ames", "nombre_personnes_evangelisees",
            "nombre_nouvelles_naissances", "personnes", "type_bergerie", "bergerie_id",
            "bergerie_nom", "famille_impact_id", "famille_impact_nom"
        ]
        
        for field in allowed_fields:
            if field in data:
                update_fields[field] = data[field]
        
        if not update_fields:
            return {"message": "Aucune modification apportée"}
        
        update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
        
        await db.evangelisation_v2.update_one(
            {"id": record_id},
            {"$set": update_fields}
        )
        
        return {"message": "Enregistrement modifié avec succès"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating evangelisation record: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/evangelisation/record/{record_id}")
async def get_evangelisation_record(record_id: str):
    """Récupérer un enregistrement d'évangélisation spécifique"""
    record = await db.evangelisation_v2.find_one({"id": record_id}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Enregistrement non trouvé")
    return record


@router.get("/evangelisation/dates/{ville}")
async def get_evangelisation_dates(ville: str):
    """Récupérer toutes les dates uniques d'évangélisation pour une ville"""
    try:
        # Récupérer toutes les dates uniques
        pipeline = [
            {"$match": {"ville": ville}},
            {"$group": {"_id": "$date_evangelisation"}},
            {"$sort": {"_id": -1}},
            {"$limit": 100}
        ]
        
        results = await db.evangelisation_v2.aggregate(pipeline).to_list(100)
        dates = [r["_id"] for r in results if r["_id"]]
        
        return dates
    except Exception as e:
        return []


@router.get("/evangelisation/stats/{ville}")
async def get_evangelisation_stats_by_date(ville: str, date: str = None):
    """Récupérer les statistiques d'évangélisation pour une date spécifique"""
    try:
        query = {"ville": ville}
        if date:
            query["date_evangelisation"] = date
        
        # Récupérer tous les enregistrements pour cette date
        records = await db.evangelisation_v2.find(query, {"_id": 0}).to_list(500)
        
        # Calculer les totaux (avec nouveaux champs)
        total_evangelisations = len(records)
        total_gagneurs = sum(r.get("nombre_gagneurs_ames", 0) for r in records)
        total_evangelises = sum(r.get("nombre_personnes_evangelisees", 0) for r in records)
        total_receptifs = sum(r.get("nombre_personnes_receptifs", 0) for r in records)
        total_prieres_salut = sum(r.get("nombre_prieres_salut", r.get("nombre_nouvelles_naissances", 0)) for r in records)
        total_guerisons = sum(r.get("nombre_guerisons", 0) for r in records)
        total_naissances = sum(r.get("nombre_nouvelles_naissances", 0) for r in records)  # Rétrocompatibilité
        total_personnes = sum(len(r.get("personnes", [])) for r in records)
        
        # Calculer l'efficacité prières du salut
        efficacite = 0
        if total_gagneurs > 0:
            efficacite = round((total_prieres_salut / total_gagneurs) * 100, 1)
        
        # Statistiques par type - avec nouveaux champs
        empty_stats = {
            "nombre_evangelisations": 0, 
            "nombre_gagneurs_ames": 0, 
            "nombre_personnes_evangelisees": 0, 
            "nombre_personnes_receptifs": 0,
            "nombre_prieres_salut": 0,
            "nombre_guerisons": 0,
            "nombre_nouvelles_naissances": 0
        }
        stats_eglise = empty_stats.copy()
        stats_bergerie_promotion = empty_stats.copy()
        stats_bergerie_groupe = empty_stats.copy()
        stats_famille = empty_stats.copy()
        
        for r in records:
            type_ev = r.get("type_evangelisation", "eglise")
            type_berg = r.get("type_bergerie", "")
            
            target_stats = None
            if type_ev == "eglise":
                target_stats = stats_eglise
            elif type_ev == "bergerie":
                if type_berg == "promotion":
                    target_stats = stats_bergerie_promotion
                else:
                    target_stats = stats_bergerie_groupe
            elif type_ev == "famille_impact":
                target_stats = stats_famille
            
            if target_stats:
                target_stats["nombre_evangelisations"] += 1
                target_stats["nombre_gagneurs_ames"] += r.get("nombre_gagneurs_ames", 0)
                target_stats["nombre_personnes_evangelisees"] += r.get("nombre_personnes_evangelisees", 0)
                target_stats["nombre_personnes_receptifs"] += r.get("nombre_personnes_receptifs", 0)
                target_stats["nombre_prieres_salut"] += r.get("nombre_prieres_salut", r.get("nombre_nouvelles_naissances", 0))
                target_stats["nombre_guerisons"] += r.get("nombre_guerisons", 0)
                target_stats["nombre_nouvelles_naissances"] += r.get("nombre_nouvelles_naissances", 0)
        
        return {
            "records": records,
            "stats": {
                "total": {
                    "nombre_evangelisations": total_evangelisations,
                    "nombre_gagneurs_ames": total_gagneurs,
                    "nombre_personnes_evangelisees": total_evangelises,
                    "nombre_personnes_receptifs": total_receptifs,
                    "nombre_prieres_salut": total_prieres_salut,
                    "nombre_guerisons": total_guerisons,
                    "nombre_nouvelles_naissances": total_naissances,
                    "total_personnes": total_personnes,
                    "efficacite": efficacite
                },
                "eglise": stats_eglise,
                "bergerie_promotion": stats_bergerie_promotion,
                "bergerie_groupe": stats_bergerie_groupe,
                "famille_impact": stats_famille
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


