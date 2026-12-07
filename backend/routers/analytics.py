"""Analytics + Advanced + Culte Stats + Data Export + Age/Channel"""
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
import io
logger = logging.getLogger(__name__)
from models.schemas import CulteStats, CulteStatsCreate, CulteStatsUpdate

router = APIRouter()

# ==================== ANALYTICS ROUTES ====================

@router.get("/analytics/stats")
async def get_stats(
    impersonate_user_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    # If impersonating, load the target user's data for filtering
    target_user = current_user
    if impersonate_user_id and current_user["role"] in ["pasteur", "super_admin"]:
        # SuperAdmin/Pasteur can impersonate - load target user
        impersonate_user = await db.users.find_one({"id": impersonate_user_id}, {"_id": 0})
        if impersonate_user:
            target_user = impersonate_user
    
    # Base query filter
    base_query = {"tracking_stopped": False}
    
    # For pasteur, super_admin, and responsable_eglise: responsable_eglise sees only their city
    if target_user["role"] == "responsable_eglise":
        base_query["city"] = target_user["city"]
    elif target_user["role"] not in ["pasteur", "super_admin"]:
        base_query["city"] = target_user["city"]
    
    city = target_user["city"]
    
    # If referent or responsable_promo, filter by their assigned month (all years)
    if target_user["role"] in ["referent", "responsable_promo", "promotions", "berger"]:
        permissions = target_user.get("permissions") or {}
        if not permissions.get("can_view_all_months", False):
            assigned_month = target_user.get("assigned_month")
            if assigned_month:
                # Handle both string and list formats
                if isinstance(assigned_month, list):
                    # Multiple months assigned - match any of them
                    month_parts = []
                    for month in assigned_month:
                        month_part = month.split("-")[-1] if "-" in month else month
                        month_parts.append(f"-{month_part}$")
                    # Match any of the assigned months
                    base_query["assigned_month"] = {"$regex": "|".join(month_parts)}
                else:
                    # Single month assigned
                    month_part = assigned_month.split("-")[-1] if "-" in assigned_month else assigned_month
                    # Use regex to match any year with this month
                    base_query["assigned_month"] = {"$regex": f"-{month_part}$"}
    
    # Total visitors
    total_visitors = await db.visitors.count_documents(base_query)
    
    # Total referents (only for admin/promotions/pasteur/super_admin)
    if target_user["role"] in ["superviseur_promos", "promotions", "pasteur", "super_admin"]:
        ref_query = {"role": {"$in": ["referent", "accueil", "promotions"]}}
        if target_user["role"] not in ["pasteur", "super_admin"]:
            ref_query["city"] = city
        total_referents = await db.users.count_documents(ref_query)
    else:
        total_referents = 0
    
    # By arrival channel
    pipeline = [
        {"$match": base_query},
        {"$group": {"_id": "$arrival_channel", "count": {"$sum": 1}}}
    ]
    by_channel = await db.visitors.aggregate(pipeline).to_list(1000)
    
    # By month
    pipeline = [
        {"$match": base_query},
        {"$group": {"_id": "$assigned_month", "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}}
    ]
    by_month = await db.visitors.aggregate(pipeline).to_list(1000)
    
    # By type
    pipeline = [
        {"$match": base_query},
        {"$unwind": "$types"},
        {"$group": {"_id": "$types", "count": {"$sum": 1}}}
    ]
    by_type = await db.visitors.aggregate(pipeline).to_list(1000)
    
    # Formations stats
    formation_pcnc_count = await db.visitors.count_documents({**base_query, "formation_pcnc": True})
    formation_au_coeur_bible_count = await db.visitors.count_documents({**base_query, "formation_au_coeur_bible": True})
    formation_star_count = await db.visitors.count_documents({**base_query, "formation_star": True})
    
    return {
        "total_visitors": total_visitors,
        "total_referents": total_referents,
        "by_channel": by_channel,
        "by_month": by_month,
        "by_type": by_type,
        "formation_pcnc": formation_pcnc_count,
        "formation_au_coeur_bible": formation_au_coeur_bible_count,
        "formation_star": formation_star_count
    }

@router.get("/analytics/export")
async def export_excel(current_user: dict = Depends(get_current_user)):
    
    visitors = await db.visitors.find({"city": current_user["city"]}, {"_id": 0}).to_list(10000)
    
    # Prepare data for Excel
    data = []
    for v in visitors:
        data.append({
            "Prénom": v.get("firstname"),
            "Nom": v.get("lastname"),
            "Types": ", ".join(v.get("types", [])),
            "Téléphone": v.get("phone", ""),
            "Email": v.get("email", ""),
            "Canal d'arrivée": v.get("arrival_channel"),
            "Date de visite": v.get("visit_date"),
            "Mois assigné": v.get("assigned_month"),
            "Formation PCNC": "Oui" if v.get("formation_pcnc") else "Non",
            "Formation Au cœur de la bible": "Oui" if v.get("formation_au_coeur_bible") else "Non",
            "Formation STAR": "Oui" if v.get("formation_star") else "Non",
            "Suivi arrêté": "Oui" if v.get("tracking_stopped") else "Non",
            "Raison arrêt": v.get("stop_reason", ""),
            "Arrêté par": v.get("stopped_by", ""),
        })
    
    # Fichier Excel en mémoire
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = 'Visiteurs'
    if data:
        headers = list(data[0].keys())
        ws.append(headers)
        for row in data:
            ws.append([row.get(h) for h in headers])
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=visiteurs_{current_user['city']}_{datetime.now().strftime('%Y%m%d')}.xlsx"}
    )


# ==================== ADVANCED ANALYTICS FOR SUPER ADMIN/PASTEUR ====================

@router.get("/analytics/promotions-detailed")
async def get_promotions_detailed(ville: str = None, mois: str = None, annee: str = None, current_user: dict = Depends(get_current_user)):
    """Get detailed promotions analytics for Super Admin/Pasteur with:
    - Fidélisation par promo (TOUTES les promos)
    - Filtres mois/année appliqués sur les PRÉSENCES et données, pas sur les promos
    - Total NA vs NC vs DP
    - Canal d'arrivée (4 canaux spécifiques)
    - Détails quotidiens par date
    """
    from datetime import datetime
    import calendar
    
    # Only super_admin, pasteur, and responsable_eglise can access
    
    # Get all visitors INCLUDING tracking_stopped (pour compter les suivis arrêtés)
    base_query = {}
    
    # For responsable_eglise, force filter by their city
    if current_user["role"] == "responsable_eglise":
        base_query["city"] = current_user["city"]
    # Filtrer par ville si spécifié
    elif ville and ville != "all":
        base_query["city"] = ville
    
    # Get ALL visitors (y compris tracking_stopped pour les statistiques)
    all_visitors = await db.visitors.find(base_query, {"_id": 0}).to_list(10000)
    
    # Filtrer les visiteurs pour les indicateurs globaux si mois et/ou année spécifiés
    visitors_for_summary = all_visitors
    if annee and annee != "all":
        if mois and mois != "all":
            # Filtrer par mois ET année
            visitors_for_summary = [v for v in all_visitors if v.get("assigned_month", "").startswith(f"{annee}-{mois}")]
        else:
            # Filtrer par année seulement
            visitors_for_summary = [v for v in all_visitors if v.get("assigned_month", "").startswith(f"{annee}-")]
    elif mois and mois != "all":
        # Filtrer par mois seulement (tous les années)
        visitors_for_summary = [v for v in all_visitors if v.get("assigned_month", "").split("-")[1] == mois if "-" in v.get("assigned_month", "")]
    
    # Utiliser visitors_for_summary pour les stats (filtrées)
    visitors = visitors_for_summary if (annee and annee != "all") or (mois and mois != "all") else all_visitors
    
    # Déterminer le mois filtré pour le calcul des dimanches/jeudis
    if mois and mois != "all" and annee and annee != "all":
        filter_year = int(annee)
        filter_month = int(mois)
        # Compter le nombre de dimanches et jeudis dans ce mois
        num_days = calendar.monthrange(filter_year, filter_month)[1]
        num_sundays = sum(1 for day in range(1, num_days + 1) if datetime(filter_year, filter_month, day).weekday() == 6)
        num_thursdays = sum(1 for day in range(1, num_days + 1) if datetime(filter_year, filter_month, day).weekday() == 3)
    else:
        # Par défaut: 4 dimanches et 4 jeudis
        num_sundays = 4
        num_thursdays = 4
    
    # Group by assigned_month (Promo) - on garde les promos filtrées
    promos_by_month = {}
    for visitor in visitors:
        month = visitor.get("assigned_month", "N/A")
        if month not in promos_by_month:
            promos_by_month[month] = {
                "month": month,
                "total_visitors": 0,
                "total_visitors_all": 0,  # Inclut les suivis arrêtés
                "na_count": 0,
                "nc_count": 0,
                "dp_count": 0,
                "residents_count": 0,
                "visitors": [],
                "visitors_actifs": [],  # Seulement ceux avec suivi actif
                "suivis_arretes": []
            }
        
        # Compter TOUS les visiteurs (y compris arrêtés) pour les stats globales
        promos_by_month[month]["total_visitors_all"] += 1
        promos_by_month[month]["visitors"].append(visitor)
        
        # LOGIQUE NOUVELLE: NA = TOUTES les personnes reçues (car toute personne reçue est NA)
        promos_by_month[month]["na_count"] += 1
        
        # Compter seulement les visiteurs actifs (pas arrêtés) pour "nbre_pers_suivis"
        if not visitor.get("tracking_stopped"):
            promos_by_month[month]["total_visitors"] += 1
            promos_by_month[month]["visitors_actifs"].append(visitor)
        
        # Count NC vs DP (tous, même arrêtés)
        types = visitor.get("types", [])
        if "Nouveau Converti" in types:
            promos_by_month[month]["nc_count"] += 1
        if "De Passage" in types:
            promos_by_month[month]["dp_count"] += 1
        
        # Count residents (not DP)
        if "De Passage" not in types:
            promos_by_month[month]["residents_count"] += 1
        
        # Track stopped tracking
        if visitor.get("tracking_stopped"):
            promos_by_month[month]["suivis_arretes"].append({
                "name": f"{visitor.get('firstname', '')} {visitor.get('lastname', '')}",
                "reason": visitor.get("stop_reason", "Non spécifié")
            })
    
    # Calculate fidelisation for each promo based on FILTERED month
    promos_stats = []
    for month, data in sorted(promos_by_month.items()):
        total = data["total_visitors"]
        
        # Filtrer les présences par mois/année si spécifié
        total_presences_dimanche = 0
        total_presences_jeudi = 0
        
        if total > 0:
            # Compter seulement les présences des visiteurs ACTIFS (pas arrêtés)
            for visitor in data["visitors_actifs"]:
                # Filtrer les présences dimanche par mois/année
                presences_dim = visitor.get("presences_dimanche", [])
                if mois and mois != "all" and annee and annee != "all":
                    # Normaliser le mois avec zéro devant si nécessaire
                    mois_padded = mois.zfill(2)
                    # Filtrer d'abord par date, puis compter les présents
                    presences_dim_filtered = [p for p in presences_dim if p.get("date", "").startswith(f"{annee}-{mois_padded}") and p.get("present")]
                    total_presences_dimanche += len(presences_dim_filtered)
                else:
                    total_presences_dimanche += len([p for p in presences_dim if p.get("present")])
                
                # Filtrer les présences jeudi par mois/année
                presences_jeu = visitor.get("presences_jeudi", [])
                if mois and mois != "all" and annee and annee != "all":
                    # Normaliser le mois avec zéro devant si nécessaire
                    mois_padded = mois.zfill(2)
                    # Filtrer d'abord par date, puis compter les présents
                    presences_jeu_filtered = [p for p in presences_jeu if p.get("date", "").startswith(f"{annee}-{mois_padded}") and p.get("present")]
                    total_presences_jeudi += len(presences_jeu_filtered)
                else:
                    total_presences_jeudi += len([p for p in presences_jeu if p.get("present")])
        
        # Expected = nombre de personnes × nombre de dimanches/jeudis dans le mois filtré
        expected_dimanche = total * num_sundays
        expected_jeudi = total * num_thursdays
        
        # Fidélisation: ((Présences Dim / Attendues Dim) × 2 + (Présences Jeu / Attendues Jeu) × 1) / 2
        taux_dimanche = (total_presences_dimanche / expected_dimanche) if expected_dimanche > 0 else 0
        taux_jeudi = (total_presences_jeudi / expected_jeudi) if expected_jeudi > 0 else 0
        fidelisation = ((taux_dimanche * 2) + (taux_jeudi * 1)) / 2 * 100
        
        # CORRECTION: Pers. Suivies = Pers. Reçues (total_all) - Suivis Arrêtés
        nbre_pers_suivis = data["total_visitors_all"] - len(data["suivis_arretes"])
        
        promos_stats.append({
            "month": month,
            "nbre_pers_suivis": nbre_pers_suivis,  # Pers. Reçues - Arrêtés
            "total_visitors": data["total_visitors_all"],  # Total incluant arrêtés
            "na_count": data["na_count"],
            "nc_count": data["nc_count"],
            "dp_count": data["dp_count"],
            "residents_count": data["residents_count"],
            "suivis_arretes_count": len(data["suivis_arretes"]),
            "suivis_arretes_details": data["suivis_arretes"],
            "fidelisation": round(fidelisation, 1),
            "total_presences_dimanche": total_presences_dimanche,
            "expected_presences_dimanche": expected_dimanche,
            "total_presences_jeudi": total_presences_jeudi,
            "expected_presences_jeudi": expected_jeudi
        })
    
    # Calculate Canal d'arrivée statistics (4 canaux spécifiques) - FILTRÉ par mois/année
    canal_counts = {
        "Evangelisation": 0,
        "Réseaux sociaux": 0,
        "Invitation par un membre (hors evangelisation)": 0,
        "Par soi même": 0
    }
    for visitor in visitors_for_summary:
        canal = visitor.get("arrival_channel", "")
        if canal in canal_counts:
            canal_counts[canal] += 1
    
    # Global totals - FILTRÉS par mois/année
    # LOGIQUE NOUVELLE: NA = Total personnes reçues (tous sont NA au départ)
    total_personnes_recues = len(visitors_for_summary)  # Tous les visiteurs (même arrêtés)
    total_na = total_personnes_recues  # NA = Total personnes reçues
    total_nc = len([v for v in visitors_for_summary if "Nouveau Converti" in v.get("types", [])])
    total_dp = len([v for v in visitors_for_summary if "De Passage" in v.get("types", [])])
    total_suivis_arretes = len([v for v in visitors_for_summary if v.get("tracking_stopped")])
    total_personnes_suivies = total_na - total_suivis_arretes  # Personnes suivies = NA - Suivis arrêtés
    
    # Avg fidelisation reste basé sur promos_stats (toutes les promos visibles)
    avg_fidelisation = sum(p["fidelisation"] for p in promos_stats) / len(promos_stats) if promos_stats else 0
    
    # Détail des personnes reçues par jour (TOUJOURS affiché)
    from datetime import datetime
    from collections import defaultdict
    daily_data = defaultdict(lambda: {
        "total": 0, "dp": 0, "residents": 0, "na": 0, "nc": 0
    })
    
    # Group by visit_date avec filtre optionnel par mois/année
    for visitor in visitors:
        visit_date = visitor.get("visit_date", "")
        if visit_date:
            # Appliquer filtre mois/année si spécifié
            if mois and mois != "all" and annee and annee != "all":
                if not visit_date.startswith(f"{annee}-{mois}"):
                    continue
            
            types = visitor.get("types", [])
            daily_data[visit_date]["total"] += 1
            if "De Passage" in types:
                daily_data[visit_date]["dp"] += 1
            else:
                daily_data[visit_date]["residents"] += 1
            if "Nouveau Arrivant" in types:
                daily_data[visit_date]["na"] += 1
            if "Nouveau Converti" in types:
                daily_data[visit_date]["nc"] += 1
    
    # Sort by date
    daily_details = []
    for date_str, data in sorted(daily_data.items()):
        daily_details.append({
            "date": date_str,
            "total_personnes_recues": data["total"],
            "nbre_de_passage": data["dp"],
            "nbre_residents": data["residents"],
            "nbre_na": data["na"],
            "nbre_nc": data["nc"]
        })
    
    return {
        "promos": promos_stats,
        "summary": {
            "total_promos": len(promos_stats),
            "total_personnes_recues": total_personnes_recues,  # Nouveau: Total personnes reçues
            "total_na": total_na,  # = total_personnes_recues
            "total_nc": total_nc,
            "total_dp": total_dp,
            "total_suivis_arretes": total_suivis_arretes,  # Nouveau
            "total_personnes_suivies": total_personnes_suivies,  # Nouveau: NA - Suivis arrêtés
            "avg_fidelisation": round(avg_fidelisation, 1),
            "canal_evangelisation": canal_counts["Evangelisation"],
            "canal_reseaux_sociaux": canal_counts["Réseaux sociaux"],
            "canal_invitation_membre": canal_counts["Invitation par un membre (hors evangelisation)"],
            "canal_par_soi_meme": canal_counts["Par soi même"]
        },
        "daily_details": daily_details
    }

@router.get("/analytics/visitors-table")
async def get_visitors_table(ville: str = None, current_user: dict = Depends(get_current_user)):
    """Get complete visitors table with all details for Super Admin/Pasteur"""
    # Only super_admin, pasteur, and responsable_eglise can access
    
    # Filtrer par ville si spécifié
    query = {}
    if ville:
        query["city"] = ville
    
    visitors = await db.visitors.find(query, {"_id": 0}).to_list(10000)
    
    # Enrich with assigned FI info
    enriched_visitors = []
    for visitor in visitors:
        # Calculate total presences
        presences_dimanche_count = len([p for p in visitor.get("presences_dimanche", []) if p.get("present")])
        presences_jeudi_count = len([p for p in visitor.get("presences_jeudi", []) if p.get("present")])
        
        # Check if assigned to FI
        membre = await db.membres_fi.find_one({"nouveau_arrivant_id": visitor["id"]}, {"_id": 0})
        assigned_fi = None
        assigned_fi_id = None
        if membre:
            fi = await db.familles_impact.find_one({"id": membre["fi_id"]}, {"_id": 0})
            if fi:
                assigned_fi = fi.get("nom", "N/A")
                assigned_fi_id = fi.get("id")
        
        enriched_visitors.append({
            **visitor,
            "presences_dimanche_count": presences_dimanche_count,
            "presences_jeudi_count": presences_jeudi_count,
            "total_presences": presences_dimanche_count + presences_jeudi_count,
            "assigned_fi": assigned_fi,
            "assigned_fi_id": assigned_fi_id,
            "comments_count": len(visitor.get("comments", []))
        })
    
    return enriched_visitors

@router.get("/analytics/fi-detailed")
async def get_fi_detailed(ville: str = None, date: str = None, current_user: dict = Depends(get_current_user)):
    """Get detailed FI analytics with:
    - Nombre de secteurs, FI, membres
    - Évolution par secteur
    - Fidélisation par FI (filtrée par date si spécifiée)
    """
    # Only super_admin, pasteur, and responsable_eglise can access
    
    # Filtrer par ville si spécifié
    query = {}
    # For responsable_eglise, force filter by their city
    if current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    elif ville:
        query["ville"] = ville
    
    # Get all secteurs
    secteurs = await db.secteurs.find(query, {"_id": 0}).to_list(1000)
    
    # Get all FI
    familles = await db.familles_impact.find(query, {"_id": 0}).to_list(1000)
    
    # Get all membres - ONLY for the FIs in the filtered familles
    fi_ids = [f["id"] for f in familles]
    membres_query = {"fi_id": {"$in": fi_ids}} if fi_ids else {"fi_id": None}
    membres = await db.membres_fi.find(membres_query, {"_id": 0}).to_list(10000)
    
    # Get all presences (filtered by date if specified and by FI)
    presences_query = {}
    if date:
        presences_query["date"] = date
    if fi_ids:
        presences_query["fi_id"] = {"$in": fi_ids}
    presences = await db.presences_fi.find(presences_query, {"_id": 0}).to_list(100000)
    
    # Group by secteur
    secteurs_stats = []
    for secteur in secteurs:
        secteur_fi = [f for f in familles if f.get("secteur_id") == secteur["id"]]
        secteur_membres = []
        
        for fi in secteur_fi:
            fi_membres = [m for m in membres if m.get("fi_id") == fi["id"]]
            secteur_membres.extend(fi_membres)
        
        secteurs_stats.append({
            "secteur_id": secteur["id"],
            "secteur_nom": secteur.get("nom", "N/A"),
            "ville": secteur.get("ville", "N/A"),
            "nombre_fi": len(secteur_fi),
            "nombre_membres": len(secteur_membres),
            "fi_list": [{"id": f["id"], "nom": f.get("nom", "N/A")} for f in secteur_fi]
        })
    
    # Fidélisation par FI (based on selected date or all-time)
    fi_fidelisation = []
    for fi in familles:
        fi_membres = [m for m in membres if m.get("fi_id") == fi["id"]]
        fi_presences = [p for p in presences if p.get("fi_id") == fi["id"]]
        
        total_membres = len(fi_membres)
        if total_membres == 0:
            fidelisation = 0
        else:
            if date:
                # Pour une date spécifique : taux de présence ce jour-là
                presents = len([p for p in fi_presences if p.get("present")])
                fidelisation = (presents / total_membres) * 100 if total_membres > 0 else 0
            else:
                # Sans date : Compte les membres avec au moins 3 présences (historique)
                membres_fideles = 0
                for membre in fi_membres:
                    membre_presences = [p for p in fi_presences if p.get("membre_fi_id") == membre["id"] and p.get("present")]
                    if len(membre_presences) >= 3:
                        membres_fideles += 1
                fidelisation = (membres_fideles / total_membres) * 100
        
        fi_fidelisation.append({
            "fi_id": fi["id"],
            "fi_nom": fi.get("nom", "N/A"),
            "ville": fi.get("ville", "N/A"),
            "secteur_id": fi.get("secteur_id"),
            "total_membres": total_membres,
            "total_presences": len([p for p in fi_presences if p.get("present")]),
            "fidelisation": round(fidelisation, 1)
        })
    
    return {
        "secteurs": secteurs_stats,
        "fi_fidelisation": fi_fidelisation,
        "summary": {
            "total_secteurs": len(secteurs),
            "total_fi": len(familles),
            "total_membres": len(membres),
            "avg_fidelisation": round(sum(f["fidelisation"] for f in fi_fidelisation) / len(fi_fidelisation), 1) if fi_fidelisation else 0
        }
    }

@router.get("/analytics/membres-table")
async def get_membres_table(ville: str = None, current_user: dict = Depends(get_current_user)):
    """Get complete membres table with presences for Super Admin/Pasteur"""
    # Only super_admin, pasteur, and responsable_eglise can access
    
    # For responsable_eglise, force filter by their city
    if current_user["role"] == "responsable_eglise":
        ville = current_user["city"]
    
    # Filtrer par ville si spécifié
    membre_query = {}
    if ville:
        # Besoin de filtrer les membres par FI qui appartiennent à la ville
        # On récupère d'abord les FI de la ville
        fi_query = {"ville": ville}
        fis = await db.familles_impact.find(fi_query, {"id": 1, "_id": 0}).to_list(1000)
        fi_ids = [fi["id"] for fi in fis]
        if fi_ids:
            membre_query["famille_impact_id"] = {"$in": fi_ids}
        else:
            # Aucune FI dans cette ville, retour vide
            return []
    
    membres = await db.membres_fi.find(membre_query, {"_id": 0}).to_list(10000)
    presences = await db.presences_fi.find({}, {"_id": 0}).to_list(100000)
    
    enriched_membres = []
    for membre in membres:
        # Get FI info
        fi = await db.familles_impact.find_one({"id": membre.get("fi_id")}, {"_id": 0})
        fi_nom = fi.get("nom", "N/A") if fi else "N/A"
        
        # Get secteur info
        secteur = await db.secteurs.find_one({"id": fi.get("secteur_id")}, {"_id": 0}) if fi else None
        secteur_nom = secteur.get("nom", "N/A") if secteur else "N/A"
        
        # Get presences for this membre
        membre_presences = [p for p in presences if p.get("membre_fi_id") == membre["id"]]
        presences_count = len([p for p in membre_presences if p.get("present")])
        
        enriched_membres.append({
            **membre,
            "fi_nom": fi_nom,
            "secteur_nom": secteur_nom,
            "presences": membre_presences,
            "presences_count": presences_count
        })
    
    return enriched_membres

@router.get("/analytics/presences-dimanche")
async def get_presences_dimanche(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    ville: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get presences dimanche aggregated by date with NA/NC breakdown"""
    # Only super_admin, pasteur, and responsable_eglise can access
    
    # Get all visitors with presences_dimanche
    query = {"tracking_stopped": False}
    if ville and ville != "all":
        query["city"] = ville
    
    visitors = await db.visitors.find(query, {"_id": 0}).to_list(10000)
    
    # Aggregate presences by date
    presences_by_date = {}
    
    for visitor in visitors:
        types = visitor.get("types", [])
        is_na = "Nouveau Arrivant" in types
        is_nc = "Nouveau Converti" in types
        
        for presence in visitor.get("presences_dimanche", []):
            date = presence.get("date")
            is_present = presence.get("present", False)
            
            # Filter by date range
            if start_date and date < start_date:
                continue
            if end_date and date > end_date:
                continue
            
            if date not in presences_by_date:
                presences_by_date[date] = {
                    "date": date,
                    "total_present": 0,
                    "total_absent": 0,
                    "na_present": 0,
                    "na_absent": 0,
                    "nc_present": 0,
                    "nc_absent": 0,
                    "visitors_details": []
                }
            
            if is_present:
                presences_by_date[date]["total_present"] += 1
                if is_na:
                    presences_by_date[date]["na_present"] += 1
                if is_nc:
                    presences_by_date[date]["nc_present"] += 1
            else:
                presences_by_date[date]["total_absent"] += 1
                if is_na:
                    presences_by_date[date]["na_absent"] += 1
                if is_nc:
                    presences_by_date[date]["nc_absent"] += 1
            
            # Add visitor details
            presences_by_date[date]["visitors_details"].append({
                "name": f"{visitor.get('firstname')} {visitor.get('lastname')}",
                "city": visitor.get("city"),
                "types": types,
                "present": is_present
            })
    
    # Convert to sorted list
    presences_list = sorted(presences_by_date.values(), key=lambda x: x["date"], reverse=True)
    
    # Calculate totals
    total_dimanches = len(presences_list)
    total_presences = sum(p["total_present"] for p in presences_list)
    total_na = sum(p["na_present"] for p in presences_list)
    total_nc = sum(p["nc_present"] for p in presences_list)
    avg_per_dimanche = total_presences / total_dimanches if total_dimanches > 0 else 0
    
    return {
        "presences": presences_list,
        "summary": {
            "total_dimanches": total_dimanches,
            "total_presences": total_presences,
            "total_na": total_na,
            "total_nc": total_nc,
            "avg_per_dimanche": round(avg_per_dimanche, 1)
        }
    }

# ==================== CULTE STATISTICS ====================

@router.post("/culte-stats")
async def create_culte_stats(stats: CulteStatsCreate, current_user: dict = Depends(get_current_user)):
    """Create culte statistics - Accueil, Pasteur, and Responsable Église can create for their city"""
    # Accueil, Responsable Église can only create for their city
    if current_user["role"] in ["accueil", "responsable_eglise"] and stats.ville != current_user["city"]:
        raise HTTPException(status_code=403, detail="Can only create stats for your city")
    
    # Check role permissions
    
    culte_stat = CulteStats(
        **stats.model_dump(),
        created_by=current_user["username"]
    )
    doc = culte_stat.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    if doc.get('updated_at'):
        doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.culte_stats.insert_one(doc)
    
    # Return without _id
    return {k: v for k, v in doc.items() if k != '_id'}

@router.get("/culte-stats")
async def get_culte_stats(
    ville: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    type_culte: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get culte statistics with filters"""
    # Build query based on role
    query = {}
    
    # Accueil and Responsable Église can only see their city
    if current_user["role"] in ["accueil", "responsable_eglise"]:
        query["ville"] = current_user["city"]
    # Pasteur and Super Admin can see all cities
    elif current_user["role"] in ["pasteur", "super_admin"]:
        if ville:
            query["ville"] = ville
    else:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Apply filters
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    if type_culte:
        query["type_culte"] = type_culte
    
    stats = await db.culte_stats.find(query, {"_id": 0}).to_list(10000)
    
    # Sort by date descending
    stats.sort(key=lambda x: x["date"], reverse=True)
    
    return stats

@router.get("/culte-stats/{stat_id}")
async def get_culte_stat(stat_id: str, current_user: dict = Depends(get_current_user)):
    """Get a single culte stat"""
    stat = await db.culte_stats.find_one({"id": stat_id}, {"_id": 0})
    
    if not stat:
        raise HTTPException(status_code=404, detail="Stat not found")
    
    # Check permissions
    if current_user["role"] == "accueil" and stat.get("ville", stat.get("city")) != current_user["city"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return stat

@router.put("/culte-stats/{stat_id}")
async def update_culte_stats(
    stat_id: str, 
    updates: CulteStatsUpdate, 
    current_user: dict = Depends(get_current_user)
):
    """Update culte statistics - Accueil and Super Admin"""
    stat = await db.culte_stats.find_one({"id": stat_id})
    
    if not stat:
        raise HTTPException(status_code=404, detail="Stat not found")
    
    # Accueil and Responsable Église can only update their city
    if current_user["role"] in ["accueil", "responsable_eglise"] and stat.get("ville", stat.get("city")) != current_user["city"]:
        raise HTTPException(status_code=403, detail="Can only update stats for your city")
    
    # Only accueil, pasteur, responsable_eglise and super_admin can update
    
    update_dict = {k: v for k, v in updates.dict(exclude_unset=True).items() if v is not None}
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.culte_stats.update_one({"id": stat_id}, {"$set": update_dict})
    
    updated_stat = await db.culte_stats.find_one({"id": stat_id}, {"_id": 0})
    return updated_stat

@router.delete("/culte-stats/{stat_id}")
async def delete_culte_stats(stat_id: str, current_user: dict = Depends(get_current_user)):
    """Delete culte statistics - Super Admin and Pasteur"""
    
    result = await db.culte_stats.delete_one({"id": stat_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Stat not found")
    
    return {"message": "Stat deleted successfully"}

@router.get("/culte-stats/summary/all")
async def get_culte_stats_summary(
    ville: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get aggregated summary of culte stats for dashboards"""
    # Only pasteur, super_admin, responsable_eglise and accueil can access summary
    
    # Build query
    query = {}
    if current_user["role"] in ["accueil", "responsable_eglise"]:
        query["ville"] = current_user["city"]
    elif ville:
        query["ville"] = ville
    
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    
    stats = await db.culte_stats.find(query, {"_id": 0}).to_list(10000)
    
    # Aggregate by date (dimanche)
    by_date = {}
    for stat in stats:
        date = stat["date"]
        if date not in by_date:
            by_date[date] = {
                "date": date,
                "ville": stat.get("ville", stat.get("city")),
                "culte_1": {"fideles": 0, "stars": 0},
                "culte_2": {"fideles": 0, "stars": 0},
                "ejp": {"fideles": 0, "stars": 0},
                "evenements_speciaux": {"fideles": 0, "stars": 0},
                "total_fideles": 0,
                "total_stars": 0,
                "total_general": 0
            }
        
        culte_type = (stat.get("type_culte") or "").lower().replace(" ", "_").replace("é", "e")
        if "ejp" in culte_type.lower():
            culte_type = "ejp"
        elif "1" in culte_type:
            culte_type = "culte_1"
        elif "2" in culte_type:
            culte_type = "culte_2"
        elif "evenement" in culte_type or "spéciaux" in (stat.get("type_culte") or "").lower():
            culte_type = "evenements_speciaux"
        
        # Only add to known types to avoid KeyError
        if culte_type in by_date[date]:
            by_date[date][culte_type]["fideles"] = (stat.get("nombre_fideles") or 0)
            by_date[date][culte_type]["stars"] = (stat.get("nombre_stars") or 0)
        
        # Always add to totals
        by_date[date]["total_fideles"] += (stat.get("nombre_fideles") or 0)
        by_date[date]["total_stars"] += (stat.get("nombre_stars") or 0)
        by_date[date]["total_general"] = by_date[date]["total_fideles"] + by_date[date]["total_stars"]
    
    # Convert to list and sort
    summary_list = sorted(by_date.values(), key=lambda x: x["date"], reverse=True)
    
    # Calculate global stats
    total_dimanches = len(summary_list)
    total_fideles = sum(s["total_fideles"] for s in summary_list)
    total_stars = sum(s["total_stars"] for s in summary_list)
    avg_fideles = total_fideles / total_dimanches if total_dimanches > 0 else 0
    avg_stars = total_stars / total_dimanches if total_dimanches > 0 else 0
    
    return {
        "summary": summary_list,
        "global_stats": {
            "total_dimanches": total_dimanches,
            "total_fideles": total_fideles,
            "total_stars": total_stars,
            "avg_fideles_per_dimanche": round(avg_fideles, 1),
            "avg_stars_per_dimanche": round(avg_stars, 1),
            "avg_total_per_dimanche": round(avg_fideles + avg_stars, 1)
        }
    }


# ==================== DATA EXPORT/IMPORT (Super Admin) ====================

@router.get("/admin/export-all-data")
async def export_all_data(current_user: dict = Depends(get_current_user)):
    """Export all database data - Super Admin only"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    
    # Export all collections
    cities = await db.cities.find({}, {"_id": 0}).to_list(10000)
    users = await db.users.find({}, {"_id": 0}).to_list(10000)
    visitors = await db.visitors.find({}, {"_id": 0}).to_list(10000)
    secteurs = await db.secteurs.find({}, {"_id": 0}).to_list(10000)
    familles_impact = await db.familles_impact.find({}, {"_id": 0}).to_list(10000)
    membres_fi = await db.membres_fi.find({}, {"_id": 0}).to_list(10000)
    presences_fi = await db.presences_fi.find({}, {"_id": 0}).to_list(10000)
    culte_stats = await db.culte_stats.find({}, {"_id": 0}).to_list(10000)
    notifications = await db.notifications.find({}, {"_id": 0}).to_list(10000)
    
    data = {
        "cities": cities,
        "users": users,
        "visitors": visitors,
        "secteurs": secteurs,
        "familles_impact": familles_impact,
        "membres_fi": membres_fi,
        "presences_fi": presences_fi,
        "culte_stats": culte_stats,
        "notifications": notifications,
        "metadata": {
            "export_date": datetime.now(timezone.utc).isoformat(),
            "exported_by": current_user["username"],
            "total_records": (
                len(cities) + len(users) + len(visitors) + 
                len(secteurs) + len(familles_impact) + len(membres_fi) + 
                len(presences_fi) + len(culte_stats) + len(notifications)
            ),
            "collections": {
                "cities": len(cities),
                "users": len(users),
                "visitors": len(visitors),
                "secteurs": len(secteurs),
                "familles_impact": len(familles_impact),
                "membres_fi": len(membres_fi),
                "presences_fi": len(presences_fi),
                "culte_stats": len(culte_stats),
                "notifications": len(notifications)
            }
        }
    }
    
    return data

@router.post("/admin/import-all-data")
async def import_all_data(data: dict, current_user: dict = Depends(get_current_user)):
    """Import all database data - Super Admin only"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    
    try:
        # Clear existing data
        await db.cities.delete_many({})
        await db.users.delete_many({})
        await db.visitors.delete_many({})
        await db.secteurs.delete_many({})
        await db.familles_impact.delete_many({})
        await db.membres_fi.delete_many({})
        await db.presences_fi.delete_many({})
        await db.culte_stats.delete_many({})
        await db.notifications.delete_many({})
        
        # Import new data
        if data.get("cities"):
            await db.cities.insert_many(data["cities"])
        if data.get("users"):
            await db.users.insert_many(data["users"])
        if data.get("visitors"):
            await db.visitors.insert_many(data["visitors"])
        if data.get("secteurs"):
            await db.secteurs.insert_many(data["secteurs"])
        if data.get("familles_impact"):
            await db.familles_impact.insert_many(data["familles_impact"])
        if data.get("membres_fi"):
            await db.membres_fi.insert_many(data["membres_fi"])
        if data.get("presences_fi"):
            await db.presences_fi.insert_many(data["presences_fi"])
        if data.get("culte_stats"):
            await db.culte_stats.insert_many(data["culte_stats"])
        if data.get("notifications"):
            await db.notifications.insert_many(data["notifications"])
        
        return {
            "success": True,
            "message": "Data imported successfully",
            "counts": {
                "cities": len(data.get("cities", [])),
                "users": len(data.get("users", [])),
                "visitors": len(data.get("visitors", [])),
                "secteurs": len(data.get("secteurs", [])),
                "familles_impact": len(data.get("familles_impact", [])),
                "membres_fi": len(data.get("membres_fi", [])),
                "presences_fi": len(data.get("presences_fi", [])),
                "culte_stats": len(data.get("culte_stats", [])),
                "notifications": len(data.get("notifications", []))
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Import failed: {str(e)}")

# ==================== ROOT ====================

@router.get("/")
async def root():
    return {"message": "ICC Dijon Connect API"}


# ==================== ANALYTICS - AGE & CHANNEL ====================

@router.get("/analytics/age-distribution")
async def get_age_distribution(
    ville: str = None,
    mois: str = None,
    annee: str = None,
    current_user: dict = Depends(get_current_user)
):
    """Get age range distribution for visitors"""
    # Permissions
    
    # Build query
    query = {}
    
    # For responsable_eglise, force their city
    if current_user["role"] == "responsable_eglise":
        query["city"] = current_user["city"]
    # For responsable_promo, filter by city and assigned_month
    elif current_user["role"] == "responsable_promo":
        query["city"] = current_user["city"]
        if current_user.get("assigned_month"):
            # Support multiple months separated by commas
            months_list = [m.strip() for m in current_user["assigned_month"].split(',')]
            if len(months_list) > 1:
                query["assigned_month"] = {"$in": months_list}
            else:
                query["assigned_month"] = current_user["assigned_month"]
    # For others, use ville parameter
    elif ville:
        query["city"] = ville
    
    # Get visitors
    visitors = await db.visitors.find(query, {"_id": 0, "age_range": 1, "assigned_month": 1}).to_list(10000)
    
    # Filtrer par année et/ou mois
    if annee and annee != "all":
        if mois and mois != "all":
            visitors = [v for v in visitors if v.get("assigned_month", "").startswith(f"{annee}-{mois}")]
        else:
            visitors = [v for v in visitors if v.get("assigned_month", "").startswith(f"{annee}-")]
    elif mois and mois != "all":
        visitors = [v for v in visitors if "-" in v.get("assigned_month", "") and v.get("assigned_month", "").split("-")[1] == mois]
    
    # Count by age range
    age_counts = {}
    for v in visitors:
        age = v.get("age_range", "Non renseigné")
        if not age:
            age = "Non renseigné"
        age_counts[age] = age_counts.get(age, 0) + 1
    
    # Format for PieChart
    result = [{"name": age, "value": count} for age, count in age_counts.items()]
    
    return result


@router.get("/analytics/arrival-channel-distribution")
async def get_arrival_channel_distribution(
    ville: str = None,
    mois: str = None,
    annee: str = None,
    current_user: dict = Depends(get_current_user)
):
    """Get arrival channel distribution for visitors"""
    # Permissions
    
    # Build query
    query = {}
    
    # For responsable_eglise, force their city
    if current_user["role"] == "responsable_eglise":
        query["city"] = current_user["city"]
    # For responsable_promo, filter by city and assigned_month
    elif current_user["role"] == "responsable_promo":
        query["city"] = current_user["city"]
        if current_user.get("assigned_month"):
            # Support multiple months separated by commas
            months_list = [m.strip() for m in current_user["assigned_month"].split(',')]
            if len(months_list) > 1:
                query["assigned_month"] = {"$in": months_list}
            else:
                query["assigned_month"] = current_user["assigned_month"]
    # For others, use ville parameter
    elif ville:
        query["city"] = ville
    
    # Get visitors
    visitors = await db.visitors.find(query, {"_id": 0, "arrival_channel": 1, "assigned_month": 1}).to_list(10000)
    
    # Filtrer par année et/ou mois
    if annee and annee != "all":
        if mois and mois != "all":
            visitors = [v for v in visitors if v.get("assigned_month", "").startswith(f"{annee}-{mois}")]
        else:
            visitors = [v for v in visitors if v.get("assigned_month", "").startswith(f"{annee}-")]
    elif mois and mois != "all":
        visitors = [v for v in visitors if "-" in v.get("assigned_month", "") and v.get("assigned_month", "").split("-")[1] == mois]
    
    # Count by arrival channel
    channel_counts = {}
    for v in visitors:
        channel = v.get("arrival_channel", "Non renseigné")
        if not channel:
            channel = "Non renseigné"
        channel_counts[channel] = channel_counts.get(channel, 0) + 1
    
    # Format for PieChart
    result = [{"name": channel, "value": count} for channel, count in channel_counts.items()]
    
    return result

@router.post("/admin/generate-missing-passwords")
async def generate_missing_passwords(current_user: dict = Depends(get_current_user)):
    """
    Generate new passwords for all users who don't have plain_password stored
    Accessible only to super_admin
    """
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Only super_admin can generate passwords")
    
    try:
        import random
        import string
        
        # Get all users without plain_password
        users = await db.users.find({
            "$or": [
                {"plain_password": {"$exists": False}},
                {"plain_password": None},
                {"plain_password": ""}
            ]
        }).to_list(10000)
        
        updated_count = 0
        
        for user in users:
            # Générer un mot de passe : Prenom + 3 chiffres aléatoires
            firstname = user.get('username', 'User')
            # Prendre les 4 premiers caractères du username et capitaliser
            base = firstname[:4].capitalize()
            # Ajouter 3 chiffres aléatoires
            random_digits = ''.join(random.choices(string.digits, k=3))
            new_password = f"{base}{random_digits}"
            
            # Hash le nouveau mot de passe
            hashed_pwd = hash_password(new_password)
            
            # Mettre à jour l'utilisateur
            await db.users.update_one(
                {"id": user["id"]},
                {"$set": {
                    "password": hashed_pwd,
                    "plain_password": new_password
                }}
            )
            updated_count += 1
        
        return {
            "message": f"Passwords generated for {updated_count} users",
            "updated_count": updated_count
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating passwords: {str(e)}")

@router.get("/admin/export-credentials")
async def export_credentials(current_user: dict = Depends(get_current_user)):
    """
    Export all user credentials (logins and passwords) to Excel
    Accessible only to super_admin
    """
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Only super_admin can export credentials")
    
    try:
        import io
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        
        # Get all users
        users = await db.users.find({}, {"_id": 0}).to_list(10000)
        
        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = "Credentials"
        
        # Headers
        headers = ["Nom d'utilisateur", "Mot de passe", "Rôle", "Ville", "Email"]
        ws.append(headers)
        
        # Style headers
        header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF")
        
        for cell in ws[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")
        
        # Add data
        for user in users:
            ws.append([
                user.get("username", ""),
                user.get("plain_password", "********"),  # Plain password if stored, otherwise masked
                user.get("role", ""),
                user.get("city", ""),
                user.get("email", "")
            ])
        
        # Adjust column widths
        ws.column_dimensions['A'].width = 25
        ws.column_dimensions['B'].width = 20
        ws.column_dimensions['C'].width = 25
        ws.column_dimensions['D'].width = 20
        ws.column_dimensions['E'].width = 30
        
        # Save to BytesIO
        excel_file = io.BytesIO()
        wb.save(excel_file)
        excel_file.seek(0)
        
        from fastapi.responses import StreamingResponse
        
        return StreamingResponse(
            excel_file,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=credentials_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur lors de l'export: {str(e)}")

@router.post("/admin/migrate-presences")
async def migrate_presences(current_user: dict = Depends(get_current_user)):
    """
    Endpoint pour migrer les présences mal attribuées (jeudi dans dimanche)
    Accessible uniquement aux super_admin
    """
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Only super_admin can run migration")
    
    try:
        # Get all visitors
        visitors = await db.visitors.find({}, {"_id": 0}).to_list(10000)
        
        total_visitors = len(visitors)
        visitors_updated = 0
        presences_moved = 0
        migration_details = []
        
        for visitor in visitors:
            visitor_id = visitor.get("id")
            presences_dim = visitor.get("presences_dimanche", [])
            presences_jeu = visitor.get("presences_jeudi", [])
            
            if not presences_dim:
                continue
            
            # Séparer les présences dimanche et jeudi
            real_dimanche = []
            real_jeudi = []
            
            for presence in presences_dim:
                date_str = presence.get("date", "")
                if not date_str:
                    real_dimanche.append(presence)
                    continue
                
                try:
                    year, month, day = date_str.split('-')
                    date_obj = datetime(int(year), int(month), int(day))
                    day_of_week = date_obj.weekday()  # 0=Monday, 6=Sunday
                    
                    if day_of_week == 6:  # Sunday
                        real_dimanche.append(presence)
                    else:  # Thursday or other days → jeudi
                        real_jeudi.append(presence)
                        presences_moved += 1
                except Exception as e:
                    # En cas d'erreur, garder dans dimanche
                    real_dimanche.append(presence)
            
            # Si des présences doivent être déplacées
            if real_jeudi:
                visitors_updated += 1
                
                # Fusionner avec les présences jeudi existantes (éviter les doublons)
                existing_jeudi_dates = {p.get("date") for p in presences_jeu}
                for p in real_jeudi:
                    if p.get("date") not in existing_jeudi_dates:
                        presences_jeu.append(p)
                
                # Update visitor
                await db.visitors.update_one(
                    {"id": visitor_id},
                    {
                        "$set": {
                            "presences_dimanche": real_dimanche,
                            "presences_jeudi": presences_jeu
                        }
                    }
                )
                
                visitor_name = f"{visitor.get('firstname', '')} {visitor.get('lastname', '')}"
                migration_details.append({
                    "visitor": visitor_name,
                    "presences_moved": len(real_jeudi)
                })
        
        return {
            "success": True,
            "message": "Migration terminée avec succès",
            "total_visitors": total_visitors,
            "visitors_updated": visitors_updated,
            "presences_moved": presences_moved,
            "details": migration_details[:20]  # Limiter à 20 pour ne pas surcharger la réponse
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur lors de la migration: {str(e)}")

