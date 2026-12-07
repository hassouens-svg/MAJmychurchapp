"""Discipolat stats + Familles"""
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
from utils.static_data import STATIC_BERGERIES_DISCIPLES
logger = logging.getLogger(__name__)


router = APIRouter()

# ==================== STATISTIQUES GLOBALES DISCIPOLAT ====================

@router.get("/discipolat/stats-global")
async def get_discipolat_stats_global(ville: Optional[str] = None):
    """
    Récupère les statistiques globales de discipolat pour les deux types de bergeries.
    Utilise discipolat_level des visiteurs et membres_disciples.
    """
    try:
        # Récupérer toutes les villes pour le filtre
        cities_cursor = db.cities.find({})
        cities_list = []
        async for city in cities_cursor:
            cities_list.append(city.get("name"))
        
        # =============== BERGERIES PROMOTIONS (visitors) ===============
        visitor_match = {"tracking_stopped": {"$ne": True}, "deleted": {"$ne": True}}
        if ville and ville != "all":
            visitor_match["city"] = ville
        
        # Agréger les visiteurs par discipolat_level
        promo_stats = {"Confirmé": 0, "Intermédiaire": 0, "Débutant": 0, "Non classé": 0, "total": 0}
        async for visitor in db.visitors.find(visitor_match):
            level = visitor.get("discipolat_level") or "Non classé"
            if level in promo_stats:
                promo_stats[level] += 1
            else:
                promo_stats["Non classé"] += 1
            promo_stats["total"] += 1
        
        # =============== BERGERIES DISCIPLES (membres_disciples) ===============
        # Récupérer les bergeries pour avoir la ville
        bergeries_info = {}
        async for bg in db.bergeries_disciples.find({}):
            bergeries_info[bg.get("id")] = bg.get("ville", "Dijon")
        
        # Ajouter les bergeries statiques avec leur ville
        static_bergeries_villes = {
            'bg-1': 'Dijon', 'bg-2': 'Besançon', 'bg-3': 'Dijon', 'bg-4': 'Dijon', 'bg-5': 'Dijon',
            'bg-6': 'Dijon', 'bg-7': 'Besançon', 'bg-8': 'Dijon', 'bg-9': 'Dijon', 'bg-10': 'Dijon',
            'bg-11': 'Besançon', 'bg-12': 'Dijon', 'bg-13': 'Dijon', 'bg-14': 'Auxerre', 'bg-15': 'Besançon',
            'bg-16': 'Dijon', 'bg-17': 'Dijon', 'bg-18': 'Besançon', 'bg-19': 'Besançon', 'bg-20': 'Dijon',
            'bg-21': 'Dijon', 'bg-22': 'Dijon', 'bg-23': 'Dijon', 'bg-24': 'Dijon', 'bg-25': 'Dijon',
            'bg-26': 'Dijon', 'bg-27': 'Dijon', 'bg-28': 'Dijon', 'bg-29': 'Dijon', 'bg-30': 'Dijon',
            'bg-31': 'Dijon', 'bg-32': 'Dijon', 'bg-33': 'Dijon', 'bg-34': 'Dijon', 'bg-35': 'Dijon',
            'bg-36': 'Dijon', 'bg-37': 'Dijon', 'bg-38': 'Besançon', 'bg-39': 'Dijon', 'bg-40': 'Dijon',
            'bg-41': 'Chalon-sur-Saône'
        }
        bergeries_info.update(static_bergeries_villes)
        
        # Agréger les membres des bergeries disciples
        disciples_stats = {"Confirmé": 0, "Intermédiaire": 0, "Débutant": 0, "Non classé": 0, "total": 0}
        async for membre in db.membres_disciples.find({}):
            bg_id = membre.get("bergerie_id")
            member_city = bergeries_info.get(bg_id, "Dijon")
            
            # Appliquer le filtre ville si spécifié
            if ville and ville != "all" and member_city != ville:
                continue
            
            # Utiliser discipolat_level ou est_disciple comme fallback
            level = membre.get("discipolat_level")
            if not level:
                # Conversion de est_disciple vers discipolat_level
                est_disciple = membre.get("est_disciple", "Non")
                if est_disciple == "Oui":
                    level = "Confirmé"
                elif est_disciple == "En Cours":
                    level = "Intermédiaire"
                else:
                    level = "Non classé"
            
            if level in disciples_stats:
                disciples_stats[level] += 1
            else:
                disciples_stats["Non classé"] += 1
            disciples_stats["total"] += 1
        
        # Compter aussi les membres des bergeries statiques STATIC_BERGERIES_DISCIPLES
        for static_bg in STATIC_BERGERIES_DISCIPLES:
            static_bg_ville = static_bergeries_villes.get(static_bg.get("id"), "Dijon")
            
            # Appliquer le filtre ville si spécifié
            if ville and ville != "all" and static_bg_ville != ville:
                continue
            
            # Compter les membres de cette bergerie statique
            membres_statiques = static_bg.get("membres", [])
            disciples_stats["Non classé"] += len(membres_statiques)
            disciples_stats["total"] += len(membres_statiques)
        
        # Calculer le total de disciples (Intermédiaire + Confirmé)
        total_disciples = (
            promo_stats.get("Confirmé", 0) + promo_stats.get("Intermédiaire", 0) +
            disciples_stats.get("Confirmé", 0) + disciples_stats.get("Intermédiaire", 0)
        )
        
        return {
            "cities": cities_list,
            "selected_city": ville if ville else "all",
            "bergeries_promotions": {
                "label": "Bergerie (type Promotion)",
                "stats": promo_stats
            },
            "bergeries_disciples": {
                "label": "Bergerie (ex Groupes de Disciples)",
                "stats": disciples_stats
            },
            "total_personnes": promo_stats["total"] + disciples_stats["total"],
            "total_disciples": total_disciples
        }
    except Exception as e:
        logger.error(f"Erreur stats-global discipolat: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))



# ============== DISCIPOLAT - FAMILLES DE DISCIPLE (Niveau parent) ==============

@router.get("/discipolat/familles/{ville}")
async def get_familles_disciple_by_ville(ville: str):
    """Récupérer toutes les Familles de Disciple d'une ville avec leurs statistiques"""
    try:
        decoded_ville = urllib.parse.unquote(ville)
        
        # Récupérer les Familles de Disciple pour cette ville
        familles = await db.familles_disciple.find(
            {"ville": decoded_ville},
            {"_id": 0}
        ).to_list(100)
        
        # Récupérer les IDs des groupes supprimés
        deleted_ids_cursor = await db.deleted_bergeries_disciples.find({}, {"bergerie_id": 1}).to_list(500)
        deleted_ids = {d["bergerie_id"] for d in deleted_ids_cursor}
        
        # Map mois -> données réelles pour les promotions
        month_names_map = {
            '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
            '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
            '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
        }
        
        # Pour chaque famille, calculer le nombre de groupes et l'effectif total
        enriched_familles = []
        for famille in familles:
            famille_id = famille.get("id")
            
            # 1. Compter les groupes (Faiseurs de Disciple) assignés à cette famille depuis la BD
            db_groupes = await db.bergeries_disciples.find(
                {"famille_disciple_id": famille_id},
                {"_id": 0}
            ).to_list(100)
            
            db_groupe_ids = {g["id"] for g in db_groupes}
            
            # Ajouter les groupes statiques assignés à cette famille
            all_groupes = list(db_groupes)
            for static in STATIC_BERGERIES_DISCIPLES:
                if static["id"] not in db_groupe_ids and static["id"] not in deleted_ids:
                    if static.get("famille_disciple_id") == famille_id:
                        all_groupes.append(static.copy())
            
            # 2. Récupérer les promotions (bergeries) assignées à cette famille
            promo_groupes = await db.bergeries.find(
                {"famille_disciple_id": famille_id},
                {"_id": 0}
            ).to_list(100)
            
            # Calculer l'effectif total de tous les groupes de disciples
            total_effectif = 0
            enriched_groupes = []
            for g in all_groupes:
                membres_count = await db.membres_disciples.count_documents({"bergerie_id": g.get("id")})
                effectif = membres_count if membres_count > 0 else g.get("membres_count", 0)
                total_effectif += effectif
                enriched_groupes.append({
                    **g,
                    "effectif": effectif
                })
            
            # Calculer l'effectif des promotions
            total_promos = len(promo_groupes)
            for p in promo_groupes:
                # Trouver le mois de la promotion pour compter les visiteurs
                month_name = p.get("month_name", "")
                if not month_name:
                    # Extraire le mois à partir du nom (ex: "Bergerie Avril" -> "Avril")
                    nom = p.get("nom", "")
                    for mn in month_names_map.values():
                        if mn.lower() in nom.lower():
                            month_name = mn
                            break
                
                # Trouver le numéro du mois
                month_num = None
                for num, name in month_names_map.items():
                    if name == month_name:
                        month_num = num
                        break
                
                if month_num:
                    visitors_count = await db.visitors.count_documents({
                        "city": decoded_ville,
                        "assigned_month": {"$regex": f"-{month_num}$"},
                        "tracking_stopped": {"$ne": True},
                        "deleted": {"$ne": True}
                    })
                else:
                    visitors_count = p.get("total_personnes", 0)
                
                total_effectif += visitors_count
            
            enriched_familles.append({
                **famille,
                "groupes_count": len(all_groupes) + total_promos,
                "nombre_groupes": len(all_groupes) + total_promos,
                "effectif_total": total_effectif,
                "groupes": enriched_groupes
            })
        
        return {"familles": enriched_familles}
    except Exception as e:
        logger.error(f"Erreur get_familles_disciple: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/discipolat/familles")
async def create_famille_disciple(data: dict):
    """Créer une nouvelle Famille de Disciple"""
    try:
        famille = {
            "id": str(uuid.uuid4()),
            "nom": data.get("nom", ""),
            "ville": data.get("ville", ""),
            "responsable": data.get("responsable", ""),
            "description": data.get("description", ""),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.familles_disciple.insert_one(famille)
        
        # Remove MongoDB _id before returning
        famille.pop("_id", None)
        
        return {"message": "Famille de Disciple créée", "id": famille["id"], "famille": famille}
    except Exception as e:
        logger.error(f"Erreur create_famille_disciple: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/discipolat/familles/{famille_id}")
async def update_famille_disciple(famille_id: str, data: dict):
    """Mettre à jour une Famille de Disciple"""
    try:
        update_data = {
            "nom": data.get("nom"),
            "responsable": data.get("responsable"),
            "description": data.get("description"),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        # Supprimer les champs None
        update_data = {k: v for k, v in update_data.items() if v is not None}
        
        result = await db.familles_disciple.update_one(
            {"id": famille_id},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Famille non trouvée")
        
        return {"message": "Famille de Disciple mise à jour"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur update_famille_disciple: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/discipolat/familles/{famille_id}")
async def delete_famille_disciple(famille_id: str):
    """Supprimer une Famille de Disciple"""
    try:
        # D'abord, détacher tous les groupes de cette famille
        await db.bergeries.update_many(
            {"famille_disciple_id": famille_id},
            {"$unset": {"famille_disciple_id": ""}}
        )
        
        result = await db.familles_disciple.delete_one({"id": famille_id})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Famille non trouvée")
        
        return {"message": "Famille de Disciple supprimée"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur delete_famille_disciple: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/discipolat/faiseurs/{ville}")
async def get_faiseurs_disciple_by_ville(ville: str):
    """Récupérer tous les Faiseurs de Disciple (groupes de disciple ET promotions) d'une ville"""
    try:
        decoded_ville = urllib.parse.unquote(ville)
        
        # Récupérer tous les groupes de disciples pour cette ville (collection bergeries_disciples)
        db_groupes = await db.bergeries_disciples.find(
            {"ville": decoded_ville},
            {"_id": 0}
        ).to_list(500)
        
        # Récupérer la liste des bergeries supprimées
        deleted_ids_cursor = await db.deleted_bergeries_disciples.find({}, {"bergerie_id": 1}).to_list(500)
        deleted_ids = {d["bergerie_id"] for d in deleted_ids_cursor}
        
        # Créer un set des IDs existants
        existing_ids = {b["id"] for b in db_groupes}
        
        # Ajouter les bergeries statiques qui ne sont pas encore dans la DB ET qui n'ont pas été supprimées
        all_groupes = list(db_groupes)
        for static in STATIC_BERGERIES_DISCIPLES:
            if static["id"] not in existing_ids and static["id"] not in deleted_ids:
                if static.get("ville") == decoded_ville:
                    all_groupes.append(static.copy())
        
        # Récupérer aussi les bergeries (promotions) de cette ville
        bergeries_promotions = await db.bergeries.find(
            {"ville": decoded_ville},
            {"_id": 0}
        ).to_list(500)
        
        # Build REAL bergerie data from users/visitors (like the bergeries page)
        month_names_map = {
            '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
            '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
            '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
        }
        
        real_bergerie_data = {}
        for month_num, month_name in month_names_map.items():
            visitors_count = await db.visitors.count_documents({
                "city": decoded_ville,
                "assigned_month": {"$regex": f"-{month_num}$"},
                "tracking_stopped": {"$ne": True},
                "deleted": {"$ne": True}
            })
            
            bergers = await db.users.find(
                {
                    "city": decoded_ville,
                    "role": {"$in": ["referent", "berger"]},
                    "assigned_month": {"$regex": f"-{month_num}$"}
                },
                {"_id": 0, "id": 1, "username": 1, "promo_name": 1}
            ).to_list(10)
            
            berger_names = [b.get("promo_name") or b.get("username", "") for b in bergers]
            responsable = berger_names[0] if berger_names else "Non défini"
            
            real_bergerie_data[month_name] = {
                "total_personnes": visitors_count,
                "bergers": berger_names,
                "responsable": responsable,
                "berger_ids": [b.get("id") for b in bergers]
            }
        
        # Create promotions using real bergerie data
        STATIC_BERGERIES_PROMOTIONS = []
        for month_num, month_name in month_names_map.items():
            promo_id = f"bergerie-{month_name.lower()}-{decoded_ville.lower().replace(' ', '-')}"
            real_data = real_bergerie_data.get(month_name, {})
            STATIC_BERGERIES_PROMOTIONS.append({
                "id": promo_id,
                "nom": f"Bergerie {month_name}",
                "type": "promotion",
                "ville": decoded_ville,
                "month_num": month_num,
                "month_name": month_name,
                "total_personnes": real_data.get("total_personnes", 0),
                "bergers": real_data.get("bergers", []),
                "responsable": real_data.get("responsable", "Non défini"),
                "needs_password": True
            })
        
        promo_ids = {b["id"] for b in bergeries_promotions}
        for static_promo in STATIC_BERGERIES_PROMOTIONS:
            if static_promo["id"] not in promo_ids:
                bergeries_promotions.append(static_promo)
            else:
                # Enrich existing DB entry with real data
                for bp in bergeries_promotions:
                    if bp["id"] == static_promo["id"]:
                        bp.update({
                            "total_personnes": static_promo["total_personnes"],
                            "bergers": static_promo["bergers"],
                            "responsable": static_promo["responsable"],
                            "needs_password": True
                        })
        
        # Enrichir les groupes de disciples avec le compte de membres
        enriched = []
        for g in all_groupes:
            membres_count = await db.membres_disciples.count_documents({"bergerie_id": g.get("id")})
            if membres_count > 0:
                g["membres_count"] = membres_count
            enriched.append({
                **g,
                "effectif": membres_count if membres_count > 0 else g.get("membres_count", 0),
                "type": g.get("type", "groupe_disciple")
            })
        
        # Enrichir les promotions avec les vraies données des bergeries
        for p in bergeries_promotions:
            # Trouver le month_name : soit stocké, soit extrait du nom
            mn = p.get("month_name", "")
            if not mn:
                nom = p.get("nom", "")
                for mname in month_names_map.values():
                    if mname.lower() in nom.lower():
                        mn = mname
                        break
            real = real_bergerie_data.get(mn, {})
            enriched.append({
                **p,
                "effectif": real.get("total_personnes", 0) if real else (p.get("total_personnes", 0)),
                "responsable": real.get("responsable", p.get("responsable", "Non défini")),
                "bergers": real.get("bergers", p.get("bergers", [])),
                "type": "promotion",
                "needs_password": True
            })
        
        # Trier par type puis par nom
        enriched.sort(key=lambda x: (x.get("type", ""), x.get("nom", "")))
        
        return {"faiseurs": enriched}
    except Exception as e:
        logger.error(f"Erreur get_faiseurs_disciple: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/discipolat/faiseurs/{faiseur_id}/assign")
async def assign_faiseur_to_famille(faiseur_id: str, data: dict):
    """Assigner un Faiseur de Disciple (groupe ou promotion) à une Famille de Disciple"""
    try:
        famille_id = data.get("famille_disciple_id")
        faiseur_type = data.get("type", "groupe_disciple")
        
        # D'abord vérifier si le groupe existe dans la BD bergeries_disciples
        existing = await db.bergeries_disciples.find_one({"id": faiseur_id})
        
        if existing:
            # Mettre à jour le groupe existant
            result = await db.bergeries_disciples.update_one(
                {"id": faiseur_id},
                {"$set": {
                    "famille_disciple_id": famille_id,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            return {"message": "Faiseur assigné à la famille"}
        
        # Vérifier dans la collection bergeries (pour les promotions)
        existing_promo = await db.bergeries.find_one({"id": faiseur_id})
        if existing_promo:
            # Mettre à jour la promotion existante
            await db.bergeries.update_one(
                {"id": faiseur_id},
                {"$set": {
                    "famille_disciple_id": famille_id,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            return {"message": "Promotion assignée à la famille"}
        
        # Si le groupe n'existe pas, c'est peut-être un groupe/promotion statique
        # Vérifier d'abord les groupes de disciples statiques
        static_groupe = None
        for static in STATIC_BERGERIES_DISCIPLES:
            if static["id"] == faiseur_id:
                static_groupe = static.copy()
                break
        
        if static_groupe:
            # Créer le groupe dans la BD
            static_groupe["famille_disciple_id"] = famille_id
            static_groupe["updated_at"] = datetime.now(timezone.utc).isoformat()
            static_groupe["created_at"] = datetime.now(timezone.utc).isoformat()
            await db.bergeries_disciples.insert_one(static_groupe)
            return {"message": "Faiseur créé et assigné à la famille"}
        
        # Vérifier si c'est une promotion statique (bergerie par mois)
        if "bergerie-" in faiseur_id and faiseur_type == "promotion":
            # C'est une promotion statique, la créer dans la BD bergeries
            new_promo = {
                "id": faiseur_id,
                "nom": data.get("nom", faiseur_id),
                "type": "promotion",
                "ville": data.get("ville"),
                "famille_disciple_id": famille_id,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
            await db.bergeries.insert_one(new_promo)
            return {"message": "Promotion créée et assignée à la famille"}
        
        raise HTTPException(status_code=404, detail="Faiseur non trouvé")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur assign_faiseur: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/discipolat/faiseurs/{faiseur_id}/unassign")
async def unassign_faiseur_from_famille(faiseur_id: str):
    """Retirer un Faiseur de Disciple d'une Famille"""
    try:
        result = await db.bergeries_disciples.update_one(
            {"id": faiseur_id},
            {"$unset": {"famille_disciple_id": ""}}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Faiseur non trouvé")
        
        return {"message": "Faiseur retiré de la famille"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur unassign_faiseur: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))



@router.get("/discipolat/familles/{ville}/stats")
async def get_familles_stats(ville: str):
    """Retourne les stats de discipolat (Confirmé, Intermédiaire, Débutant, Non classé) par famille"""
    from utils.helpers import get_discipolat_level, calculate_kpi_score, KPI_WEIGHTS
    try:
        decoded_ville = urllib.parse.unquote(ville)
        
        month_names_map = {
            '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
            '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
            '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
        }
        
        familles = await db.familles_disciple.find(
            {"ville": decoded_ville},
            {"_id": 0}
        ).to_list(100)
        
        result = {}
        
        for famille in familles:
            fid = famille.get("id")
            
            # Get all groupes de disciples in this famille
            groupes = await db.bergeries_disciples.find(
                {"famille_disciple_id": fid},
                {"_id": 0, "id": 1}
            ).to_list(100)
            groupe_ids = [g["id"] for g in groupes]
            
            # Get promotions in this famille (from bergeries collection)
            promos = await db.bergeries.find(
                {"famille_disciple_id": fid},
                {"_id": 0, "id": 1, "nom": 1, "month_name": 1}
            ).to_list(100)
            
            confirme = 0
            intermediaire = 0
            debutant = 0
            non_classe = 0
            total = 0
            
            # Count statuses from membres_disciples (for groupes de disciples)
            for gid in groupe_ids:
                membres = await db.membres_disciples.find(
                    {"bergerie_id": gid},
                    {"_id": 0, "id": 1, "manual_discipolat_status": 1, "discipolat_level": 1}
                ).to_list(500)
                
                for m in membres:
                    total += 1
                    manual = m.get("manual_discipolat_status", "")
                    if manual:
                        level = manual
                    elif m.get("discipolat_level"):
                        level = m["discipolat_level"]
                    else:
                        kpi = await db.kpi_discipolat.find(
                            {"membre_id": m["id"]},
                            {"_id": 0}
                        ).to_list(50)
                        if kpi:
                            scores = [calculate_kpi_score(k) for k in kpi]
                            avg = sum(scores) / len(scores) if scores else 0
                            level = get_discipolat_level(avg)
                        else:
                            level = "Non classé"
                    
                    nl = level.lower().replace('é', 'e').replace('è', 'e')
                    if 'confirm' in nl:
                        confirme += 1
                    elif 'interm' in nl:
                        intermediaire += 1
                    elif 'debut' in nl:
                        debutant += 1
                    else:
                        non_classe += 1
            
            # Count statuses from visitors (for promotions/bergeries)
            for promo in promos:
                month_name = promo.get("month_name", "")
                if not month_name:
                    nom = promo.get("nom", "")
                    for mn in month_names_map.values():
                        if mn.lower() in nom.lower():
                            month_name = mn
                            break
                
                month_num = None
                for num, name in month_names_map.items():
                    if name == month_name:
                        month_num = num
                        break
                
                if month_num:
                    visitors = await db.visitors.find(
                        {
                            "city": decoded_ville,
                            "assigned_month": {"$regex": f"-{month_num}$"},
                            "tracking_stopped": {"$ne": True},
                            "deleted": {"$ne": True}
                        },
                        {"_id": 0, "id": 1, "manual_discipolat_status": 1, "discipolat_level": 1}
                    ).to_list(500)
                    
                    for v in visitors:
                        total += 1
                        manual = v.get("manual_discipolat_status", "")
                        if manual:
                            level = manual
                        else:
                            level = v.get("discipolat_level", "Non classé") or "Non classé"
                        
                        nl = level.lower().replace('é', 'e').replace('è', 'e')
                        if 'confirm' in nl:
                            confirme += 1
                        elif 'interm' in nl:
                            intermediaire += 1
                        elif 'debut' in nl:
                            debutant += 1
                        else:
                            non_classe += 1
            
            result[fid] = {
                "confirme": confirme,
                "intermediaire": intermediaire,
                "debutant": debutant,
                "non_classe": non_classe,
                "total": total
            }
        
        return {"stats": result}
    except Exception as e:
        logger.error(f"Erreur get_familles_stats: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))





@router.get("/discipolat/promotion-membres/{groupe_id}")
async def get_promotion_membres(groupe_id: str, ville: Optional[str] = None):
    """Récupérer les membres (visiteurs) d'une promotion/bergerie pour la présence culte.
    Pas d'authentification requise pour permettre l'accès depuis la page de présence."""
    try:
        # Extraire le mois à partir de l'ID ou du nom de la promotion
        month_names_map = {
            'janvier': '01', 'février': '02', 'fevrier': '02', 'mars': '03', 'avril': '04',
            'mai': '05', 'juin': '06', 'juillet': '07', 'août': '08', 'aout': '08',
            'septembre': '09', 'octobre': '10', 'novembre': '11', 'décembre': '12', 'decembre': '12'
        }
        
        month_num = None
        decoded_ville = urllib.parse.unquote(ville) if ville else None
        
        # Essayer de trouver la promotion dans la BD bergeries
        promo = await db.bergeries.find_one({"id": groupe_id}, {"_id": 0})
        if promo:
            decoded_ville = decoded_ville or promo.get("ville")
            month_name = promo.get("month_name", "")
            if not month_name:
                nom = promo.get("nom", "")
                for mn, num in month_names_map.items():
                    if mn in nom.lower():
                        month_num = num
                        break
            else:
                for mn, num in month_names_map.items():
                    if mn == month_name.lower():
                        month_num = num
                        break
        
        # Sinon extraire du groupe_id (format: bergerie-mois-ville)
        if not month_num:
            id_lower = groupe_id.lower()
            for mn, num in month_names_map.items():
                if mn in id_lower:
                    month_num = num
                    break
        
        if not month_num or not decoded_ville:
            return {"membres": []}
        
        # Charger les visiteurs de cette promotion
        visitors = await db.visitors.find(
            {
                "city": decoded_ville,
                "assigned_month": {"$regex": f"-{month_num}$"},
                "tracking_stopped": {"$ne": True},
                "deleted": {"$ne": True}
            },
            {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "phone": 1, "email": 1, "ejp": 1}
        ).to_list(500)
        
        # Formater comme des membres pour compatibilité avec le frontend
        membres = []
        for v in visitors:
            membres.append({
                "id": v.get("id"),
                "prenom": v.get("firstname", ""),
                "nom": v.get("lastname", ""),
                "phone": v.get("phone", ""),
                "email": v.get("email", ""),
            })
        
        return {"membres": membres}
    except Exception as e:
        logger.error(f"Erreur get_promotion_membres: {str(e)}")
        return {"membres": []}


# ==================== PRESENCE CULTE ====================

@router.post("/discipolat/presences")
async def save_presence(data: dict):
    """Enregistrer la présence pour un groupe à une date donnée"""
    try:
        famille_id = data.get("famille_id")
        groupe_id = data.get("groupe_id")
        ville = data.get("ville")
        date = data.get("date")
        present_ids = data.get("present_member_ids", [])
        
        if not groupe_id or not date:
            raise HTTPException(status_code=400, detail="groupe_id et date requis")
        
        # Upsert: update if exists for same groupe+date, create otherwise
        existing = await db.presences_culte.find_one(
            {"groupe_id": groupe_id, "date": date}
        )
        
        if existing:
            await db.presences_culte.update_one(
                {"groupe_id": groupe_id, "date": date},
                {"$set": {
                    "present_member_ids": present_ids,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }}
            )
        else:
            doc = {
                "id": str(uuid4()),
                "famille_id": famille_id,
                "groupe_id": groupe_id,
                "ville": ville,
                "date": date,
                "present_member_ids": present_ids,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.presences_culte.insert_one(doc)
        
        return {"message": "Présence enregistrée", "count": len(present_ids)}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur save_presence: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/discipolat/presences/{groupe_id}")
async def get_presences_groupe(groupe_id: str):
    """Récupérer l'historique des présences pour un groupe"""
    try:
        presences = await db.presences_culte.find(
            {"groupe_id": groupe_id},
            {"_id": 0}
        ).sort("date", -1).to_list(200)
        return {"presences": presences}
    except Exception as e:
        logger.error(f"Erreur get_presences: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/discipolat/presences/famille/{famille_id}")
async def get_presences_famille(famille_id: str):
    """Récupérer l'historique des présences pour une famille entière"""
    try:
        presences = await db.presences_culte.find(
            {"famille_id": famille_id},
            {"_id": 0}
        ).sort("date", -1).to_list(500)
        return {"presences": presences}
    except Exception as e:
        logger.error(f"Erreur get_presences_famille: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/discipolat/objectifs")
async def save_objectif(data: dict):
    """Enregistrer ou mettre à jour un objectif de présence par semaine (date)"""
    try:
        famille_id = data.get("famille_id")
        groupe_id = data.get("groupe_id")
        objectif = data.get("objectif", 0)
        ville = data.get("ville")
        date = data.get("date")  # date spécifique de la semaine
        
        target_id = groupe_id or famille_id
        if not target_id:
            raise HTTPException(status_code=400, detail="famille_id ou groupe_id requis")
        
        # Filtre par groupe/famille ET par date
        if groupe_id and date:
            filter_q = {"groupe_id": groupe_id, "date": date}
        elif groupe_id:
            filter_q = {"groupe_id": groupe_id, "date": {"$exists": False}}
        elif famille_id and date:
            filter_q = {"famille_id": famille_id, "groupe_id": None, "date": date}
        else:
            filter_q = {"famille_id": famille_id, "groupe_id": None, "date": {"$exists": False}}
        
        existing = await db.objectifs_presence.find_one(filter_q)
        if existing:
            await db.objectifs_presence.update_one(
                filter_q,
                {"$set": {"objectif": objectif, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        else:
            doc = {
                "id": str(uuid4()),
                "famille_id": famille_id,
                "groupe_id": groupe_id,
                "ville": ville,
                "date": date,
                "objectif": objectif,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.objectifs_presence.insert_one(doc)
        
        return {"message": "Objectif enregistré"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur save_objectif: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/discipolat/objectifs/{ville}")
async def get_objectifs(ville: str):
    """Récupérer tous les objectifs de présence pour une ville"""
    try:
        decoded_ville = urllib.parse.unquote(ville)
        objectifs = await db.objectifs_presence.find(
            {"ville": decoded_ville},
            {"_id": 0}
        ).to_list(200)
        return {"objectifs": objectifs}
    except Exception as e:
        logger.error(f"Erreur get_objectifs: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
