"""Familles d'Impact (old) routes"""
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
from models.schemas import AffectationFI, FamilleImpact, FamilleImpactCreate, MembreFI, MembreFICreate, PresenceFI, PresenceFICreate, Secteur, SecteurCreate

router = APIRouter()

# ==================== FAMILLES D'IMPACT ROUTES ====================

# ========== SECTEURS ==========

@router.post("/fi/secteurs")
async def create_secteur(secteur_data: SecteurCreate, current_user: dict = Depends(get_current_user)):
    # Only admin, super_admin, superviseur_fi can create secteurs
    if current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    secteur = Secteur(**secteur_data.model_dump(), created_by=current_user["username"])
    doc = secteur.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.secteurs.insert_one(doc)
    return secteur

@router.get("/fi/secteurs")
async def get_secteurs(ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    
    # Super admin peut voir toutes les villes, autres utilisateurs seulement leur ville
    if current_user["role"] == "super_admin":
        if ville:
            query["ville"] = ville
    else:
        # Forcer la ville de l'utilisateur connecté
        query["ville"] = current_user["city"]
    
    secteurs = await db.secteurs.find(query, {"_id": 0}).to_list(length=None)
    return secteurs

@router.put("/fi/secteurs/{secteur_id}")
async def update_secteur(secteur_id: str, secteur_data: SecteurCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.secteurs.update_one(
        {"id": secteur_id},
        {"$set": secteur_data.model_dump()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Secteur not found")
    
    return {"message": "Secteur updated"}

@router.delete("/fi/secteurs/{secteur_id}")
async def delete_secteur(secteur_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Check if there are FI in this secteur
    fi_count = await db.familles_impact.count_documents({"secteur_id": secteur_id})
    if fi_count > 0:
        raise HTTPException(status_code=400, detail=f"Impossible de supprimer le secteur : il contient encore {fi_count} Famille(s) d'Impact. Veuillez d'abord supprimer ou réassigner les FI.")
    
    result = await db.secteurs.delete_one({"id": secteur_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Secteur not found")
    
    return {"message": "Secteur deleted"}

# ========== FAMILLES D'IMPACT ==========

@router.post("/fi/familles-impact")
async def create_famille_impact(fi_data: FamilleImpactCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi", "responsable_secteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    fi = FamilleImpact(**fi_data.model_dump(), created_by=current_user["username"])
    doc = fi.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.familles_impact.insert_one(doc)
    return fi

@router.get("/fi/familles-impact")
async def get_familles_impact(
    secteur_id: Optional[str] = None, 
    ville: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    
    # Super admin peut voir toutes les villes, autres utilisateurs seulement leur ville
    if current_user["role"] == "super_admin":
        if ville:
            query["ville"] = ville
    else:
        # Forcer la ville de l'utilisateur connecté
        query["ville"] = current_user["city"]
    
    if secteur_id:
        query["secteur_id"] = secteur_id
    
    # Filter based on role
    if current_user["role"] == "pilote_fi" and current_user.get("assigned_fi_id"):
        query["id"] = current_user["assigned_fi_id"]
    elif current_user["role"] == "responsable_secteur" and current_user.get("assigned_secteur_id"):
        query["secteur_id"] = current_user["assigned_secteur_id"]
    
    fis = await db.familles_impact.find(query, {"_id": 0}).to_list(length=None)
    return fis

@router.get("/fi/familles-impact/{fi_id}")
async def get_famille_impact(fi_id: str, current_user: dict = Depends(get_current_user)):
    fi = await db.familles_impact.find_one({"id": fi_id}, {"_id": 0})
    if not fi:
        raise HTTPException(status_code=404, detail="Famille d'Impact not found")
    return fi

# Endpoint PUBLIC pour trouver les FI (sans authentification)
@router.get("/public/fi/all")
async def get_all_fi_public(ville: Optional[str] = None):
    """Get all FI with addresses (public access for finding nearest FI)"""
    query = {}
    if ville:
        query["ville"] = ville
    
    fis = await db.familles_impact.find(
        query, 
        {"_id": 0, "id": 1, "nom": 1, "ville": 1, "adresse": 1, "secteur_id": 1, "pilote_id": 1, "pilote_ids": 1, "heure_debut": 1, "heure_fin": 1}
    ).to_list(length=None)
    
    # Only return FIs with addresses
    fis_with_address = [fi for fi in fis if fi.get("adresse")]
    
    # Enrichir avec les infos du/des pilote(s)
    for fi in fis_with_address:
        pilotes_info = []
        
        # Handle both old (pilote_id) and new (pilote_ids) format
        pilote_ids = fi.get("pilote_ids", [])
        if fi.get("pilote_id"):
            pilote_ids.append(fi["pilote_id"])
        
        # Get info for all pilots
        for pilote_id in pilote_ids:
            pilote = await db.users.find_one(
                {"id": pilote_id}, 
                {"_id": 0, "username": 1, "telephone": 1}
            )
            if pilote:
                pilotes_info.append({
                    "nom": pilote.get("username"),
                    "telephone": pilote.get("telephone")
                })
        
        fi["pilotes"] = pilotes_info
        # Keep backward compatibility
        if pilotes_info:
            fi["pilote_nom"] = pilotes_info[0]["nom"]
            fi["pilote_telephone"] = pilotes_info[0]["telephone"]
    
    return fis_with_address

@router.put("/fi/familles-impact/{fi_id}")
async def update_famille_impact(fi_id: str, fi_data: FamilleImpactCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi", "responsable_secteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.familles_impact.update_one(
        {"id": fi_id},
        {"$set": fi_data.model_dump()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Famille d'Impact not found")
    
    return {"message": "Famille d'Impact updated"}

@router.delete("/fi/familles-impact/{fi_id}")
async def delete_famille_impact(fi_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi", "responsable_secteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Check if there are membres
    membre_count = await db.membres_fi.count_documents({"fi_id": fi_id})
    if membre_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete FI with {membre_count} members")
    
    result = await db.familles_impact.delete_one({"id": fi_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Famille d'Impact not found")
    
    return {"message": "Famille d'Impact deleted"}

# ========== MEMBRES FI ==========

@router.post("/fi/membres")
async def create_membre_fi(membre_data: MembreFICreate, current_user: dict = Depends(get_current_user)):
    # Pilote can add to their FI, others need admin permissions
    if current_user["role"] == "pilote_fi":
        if current_user.get("assigned_fi_id") != membre_data.fi_id:
            raise HTTPException(status_code=403, detail="Can only add members to your FI")
    elif current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi", "responsable_secteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    membre = MembreFI(**membre_data.model_dump())
    doc = membre.model_dump()
    doc['date_ajout'] = doc['date_ajout'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.membres_fi.insert_one(doc)
    return membre

@router.get("/fi/membres")
async def get_membres_fi(fi_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    
    # Filter for pilote
    if current_user["role"] == "pilote_fi" and current_user.get("assigned_fi_id"):
        query["fi_id"] = current_user["assigned_fi_id"]
    elif fi_id:
        query["fi_id"] = fi_id
    else:
        # Si pas de fi_id spécifique, filtrer par ville (sauf super_admin)
        if current_user["role"] != "super_admin":
            # Récupérer les FI de la ville de l'utilisateur
            fi_query = {"ville": current_user["city"]}
            fis = await db.familles_impact.find(fi_query, {"_id": 0, "id": 1}).to_list(length=None)
            fi_ids = [fi["id"] for fi in fis]
            if fi_ids:
                query["fi_id"] = {"$in": fi_ids}
            else:
                # Aucune FI dans cette ville, retourner vide
                return []
    
    membres = await db.membres_fi.find(query, {"_id": 0}).to_list(length=None)
    return membres

@router.delete("/fi/membres/{membre_id}")
async def delete_membre_fi(membre_id: str, current_user: dict = Depends(get_current_user)):
    membre = await db.membres_fi.find_one({"id": membre_id})
    if not membre:
        raise HTTPException(status_code=404, detail="Membre not found")
    
    # Check permissions
    if current_user["role"] == "pilote_fi":
        if current_user.get("assigned_fi_id") != membre["fi_id"]:
            raise HTTPException(status_code=403, detail="Permission denied")
    elif current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi", "responsable_secteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Delete all presences for this member
    await db.presences_fi.delete_many({"membre_fi_id": membre_id})
    
    result = await db.membres_fi.delete_one({"id": membre_id})
    return {"message": "Membre deleted"}

# ========== PRESENCES FI ==========

@router.post("/fi/presences")
async def create_presence_fi(presence_data: PresenceFICreate, current_user: dict = Depends(get_current_user)):
    # Get membre to check FI
    membre = await db.membres_fi.find_one({"id": presence_data.membre_fi_id})
    if not membre:
        raise HTTPException(status_code=404, detail="Membre not found")
    
    # Check permissions
    if current_user["role"] == "pilote_fi":
        if current_user.get("assigned_fi_id") != membre["fi_id"]:
            raise HTTPException(status_code=403, detail="Permission denied")
    elif current_user["role"] not in ["superviseur_promos", "super_admin", "superviseur_fi", "responsable_secteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Check if presence already exists for this date
    existing = await db.presences_fi.find_one({
        "membre_fi_id": presence_data.membre_fi_id,
        "date": presence_data.date
    })
    
    if existing:
        # Update existing
        await db.presences_fi.update_one(
            {"id": existing["id"]},
            {"$set": {
                "present": presence_data.present,
                "commentaire": presence_data.commentaire
            }}
        )
        return {"message": "Presence updated"}
    
    presence = PresenceFI(**presence_data.model_dump(), marked_by=current_user["username"])
    doc = presence.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.presences_fi.insert_one(doc)
    return presence

@router.get("/fi/presences")
async def get_presences_fi(
    fi_id: Optional[str] = None,
    date: Optional[str] = None,
    membre_fi_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    
    if membre_fi_id:
        query["membre_fi_id"] = membre_fi_id
    elif fi_id:
        # Get all membres of this FI
        membres = await db.membres_fi.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
        membre_ids = [m["id"] for m in membres]
        query["membre_fi_id"] = {"$in": membre_ids}
    
    if date:
        query["date"] = date
    
    presences = await db.presences_fi.find(query, {"_id": 0}).to_list(length=None)
    return presences

# ========== AFFECTATION NOUVEAUX ARRIVANTS ==========

@router.post("/fi/affecter-visiteur")
async def affecter_visiteur_to_fi(affectation: AffectationFI, current_user: dict = Depends(get_current_user)):
    # Get visitor
    visitor = await db.visitors.find_one({"id": affectation.nouveau_arrivant_id})
    if not visitor:
        raise HTTPException(status_code=404, detail="Nouveau arrivant not found")
    
    # Get FI
    fi = await db.familles_impact.find_one({"id": affectation.fi_id})
    if not fi:
        raise HTTPException(status_code=404, detail="Famille d'Impact not found")
    
    # Check if already membre
    existing = await db.membres_fi.find_one({
        "nouveau_arrivant_id": affectation.nouveau_arrivant_id,
        "fi_id": affectation.fi_id
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Already membre of this FI")
    
    # Create membre
    membre = MembreFI(
        prenom=visitor["firstname"],
        nom=visitor["lastname"],
        fi_id=affectation.fi_id,
        source="nouveau_arrivant",
        nouveau_arrivant_id=affectation.nouveau_arrivant_id
    )
    
    doc = membre.model_dump()
    doc['date_ajout'] = doc['date_ajout'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.membres_fi.insert_one(doc)
    return membre

@router.get("/fi/indicateurs/affectation")
async def get_indicateurs_affectation(ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    # Get all nouveaux arrivants
    query = {}
    if ville:
        query["ville"] = ville
    
    total_visitors = await db.visitors.count_documents(query)
    
    # Get affected visitors
    membres = await db.membres_fi.find(
        {"source": "nouveau_arrivant", "nouveau_arrivant_id": {"$ne": None}},
        {"_id": 0}
    ).to_list(length=None)
    
    affected_ids = [m["nouveau_arrivant_id"] for m in membres]
    affected_count = len(set(affected_ids))
    
    non_affected_count = total_visitors - affected_count
    percentage = (affected_count / total_visitors * 100) if total_visitors > 0 else 0
    
    return {
        "total_nouveaux_arrivants": total_visitors,
        "affectes": affected_count,
        "non_affectes": non_affected_count,
        "pourcentage_affectation": round(percentage, 2)
    }

# ========== STATISTIQUES FI ==========

@router.get("/fi/stats/pilote")
async def get_stats_pilote(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "pilote_fi":
        raise HTTPException(status_code=403, detail="Only for pilote_fi")
    
    # Support both old (assigned_fi_id) and new (assigned_fi_ids) format
    fi_id = current_user.get("assigned_fi_id")
    if not fi_id:
        assigned_fi_ids = current_user.get("assigned_fi_ids", [])
        if assigned_fi_ids:
            fi_id = assigned_fi_ids[0]  # Use first FI if multiple assigned
    
    if not fi_id:
        raise HTTPException(status_code=400, detail="No FI assigned to your account")
    
    # Get FI info
    fi = await db.familles_impact.find_one({"id": fi_id}, {"_id": 0})
    if not fi:
        raise HTTPException(status_code=404, detail="FI not found")
    
    # Get membres count and evolution
    membres = await db.membres_fi.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
    total_membres = len(membres)
    
    # Calculate evolution by month
    from collections import defaultdict
    evolution_membres = defaultdict(int)
    for membre in membres:
        date_ajout = membre.get("date_ajout")
        if date_ajout:
            if isinstance(date_ajout, str):
                month = date_ajout[:7]  # YYYY-MM
            else:
                month = date_ajout.strftime("%Y-%m")
            evolution_membres[month] += 1
    
    # Cumulative
    cumulative = {}
    total = 0
    for month in sorted(evolution_membres.keys()):
        total += evolution_membres[month]
        cumulative[month] = total
    
    # Get presences and calculate fidelisation
    membre_ids = [m["id"] for m in membres]
    presences = await db.presences_fi.find(
        {"membre_fi_id": {"$in": membre_ids}},
        {"_id": 0}
    ).to_list(length=None)
    
    # Calculate fidelisation by week/month/year
    from datetime import datetime
    presences_by_date = {}
    for p in presences:
        if p["present"]:
            presences_by_date[p["date"]] = presences_by_date.get(p["date"], 0) + 1
    
    # Get unique jeudis count
    unique_jeudis = len(set([p["date"] for p in presences]))
    total_presences = sum([1 for p in presences if p["present"]])
    max_possible = total_membres * unique_jeudis if unique_jeudis > 0 else 0
    fidelisation_globale = (total_presences / max_possible * 100) if max_possible > 0 else 0
    
    return {
        "fi": fi,
        "total_membres": total_membres,
        "evolution_membres": cumulative,
        "fidelisation_globale": round(fidelisation_globale, 2),
        "total_presences": total_presences,
        "jeudis_count": unique_jeudis
    }

@router.get("/fi/stats/secteur")
async def get_stats_secteur(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "responsable_secteur":
        raise HTTPException(status_code=403, detail="Only for responsable_secteur")
    
    secteur_id = current_user.get("assigned_secteur_id")
    if not secteur_id:
        raise HTTPException(status_code=400, detail="No secteur assigned")
    
    # Get secteur info
    secteur = await db.secteurs.find_one({"id": secteur_id}, {"_id": 0})
    if not secteur:
        raise HTTPException(status_code=404, detail="Secteur not found")
    
    # Get all FI in this secteur
    fis = await db.familles_impact.find({"secteur_id": secteur_id}, {"_id": 0}).to_list(length=None)
    
    # Stats per FI
    fi_stats = []
    for fi in fis:
        membres = await db.membres_fi.find({"fi_id": fi["id"]}, {"_id": 0}).to_list(length=None)
        total_membres = len(membres)
        
        # Get pilote info
        pilote = None
        if fi.get("pilote_id"):
            pilote = await db.users.find_one({"id": fi["pilote_id"]}, {"_id": 0, "password": 0})
        
        # Calculate fidelisation
        membre_ids = [m["id"] for m in membres]
        presences = await db.presences_fi.find(
            {"membre_fi_id": {"$in": membre_ids}},
            {"_id": 0}
        ).to_list(length=None)
        
        unique_jeudis = len(set([p["date"] for p in presences]))
        total_presences = sum([1 for p in presences if p["present"]])
        max_possible = total_membres * unique_jeudis if unique_jeudis > 0 else 0
        fidelisation = (total_presences / max_possible * 100) if max_possible > 0 else 0
        
        fi_stats.append({
            "fi": fi,
            "pilote": pilote,
            "total_membres": total_membres,
            "fidelisation": round(fidelisation, 2)
        })
    
    # Count pilotes
    pilotes_count = len([fi for fi in fis if fi.get("pilote_id")])
    
    return {
        "secteur": secteur,
        "nombre_fi": len(fis),
        "nombre_pilotes": pilotes_count,
        "fi_details": fi_stats
    }

@router.get("/fi/stats/superviseur")
async def get_stats_superviseur(ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superviseur_fi", "superviseur_promos", "super_admin", "pasteur"] and not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    if ville:
        query["ville"] = ville
    elif current_user["role"] == "superviseur_fi":
        query["ville"] = current_user["city"]
    
    # Get all secteurs
    secteurs = await db.secteurs.find(query, {"_id": 0}).to_list(length=None)
    
    # Get all FI
    fi_query = {}
    if ville:
        fi_query["ville"] = ville
    elif current_user["role"] == "superviseur_fi":
        fi_query["ville"] = current_user["city"]
    
    fis = await db.familles_impact.find(fi_query, {"_id": 0}).to_list(length=None)
    
    # Get all membres
    fi_ids = [fi["id"] for fi in fis]
    membres = await db.membres_fi.find({"fi_id": {"$in": fi_ids}}, {"_id": 0}).to_list(length=None)
    
    # Evolution membres by month
    from collections import defaultdict
    evolution_membres = defaultdict(int)
    for membre in membres:
        date_ajout = membre.get("date_ajout")
        if isinstance(date_ajout, str):
            month = date_ajout[:7]
        else:
            month = date_ajout.strftime("%Y-%m")
        evolution_membres[month] += 1
    
    cumulative = {}
    total = 0
    for month in sorted(evolution_membres.keys()):
        total += evolution_membres[month]
        cumulative[month] = total
    
    # Calculate global fidelisation
    membre_ids = [m["id"] for m in membres]
    presences = await db.presences_fi.find(
        {"membre_fi_id": {"$in": membre_ids}},
        {"_id": 0}
    ).to_list(length=None)
    
    unique_jeudis = len(set([p["date"] for p in presences]))
    total_presences = sum([1 for p in presences if p["present"]])
    max_possible = len(membres) * unique_jeudis if unique_jeudis > 0 else 0
    fidelisation_globale = (total_presences / max_possible * 100) if max_possible > 0 else 0
    
    # FI by secteur
    fi_by_secteur = defaultdict(int)
    for fi in fis:
        fi_by_secteur[fi["secteur_id"]] += 1
    
    secteur_details = []
    for secteur in secteurs:
        secteur_details.append({
            "secteur": secteur,
            "nombre_fi": fi_by_secteur[secteur["id"]]
        })
    
    return {
        "nombre_secteurs": len(secteurs),
        "nombre_fi_total": len(fis),
        "nombre_membres_total": len(membres),
        "evolution_membres": cumulative,
        "fidelisation_globale": round(fidelisation_globale, 2),
        "secteurs_details": secteur_details
    }

@router.get("/debug/data-structure")
async def debug_data_structure(ville: str = "Dijon", current_user: dict = Depends(get_current_user)):
    """Debug endpoint to check data structure in production"""
    try:
        # Check visitors structure
        visitor_sample = await db.visitors.find_one({"city": ville}, {"_id": 0})
        visitor_count = await db.visitors.count_documents({"city": ville})
        
        # Check culte_stats structure  
        culte_sample = await db.culte_stats.find_one({"ville": ville}, {"_id": 0})
        culte_count = await db.culte_stats.count_documents({"ville": ville})
        
        # Check all assigned_month values
        assigned_months = await db.visitors.distinct("assigned_month", {"city": ville})
        
        # Check all culte dates
        culte_dates = await db.culte_stats.distinct("date", {"ville": ville})
        
        return {
            "ville": ville,
            "visitors": {
                "count": visitor_count,
                "sample": visitor_sample,
                "assigned_months": assigned_months[:10]
            },
            "cultes": {
                "count": culte_count,
                "sample": culte_sample,
                "dates": [str(d) for d in culte_dates[:10]]
            }
        }
    except Exception as e:
        return {"error": str(e)}

@router.get("/debug/bergerie-visitors/{ville}/{bergerie_month}")
async def debug_bergerie_visitors(ville: str, bergerie_month: str):
    """Debug endpoint public pour voir les visiteurs d'une bergerie"""
    bergerie_month_normalized = bergerie_month.zfill(2)
    month_int = int(bergerie_month) if bergerie_month.isdigit() else 1
    
    # Récupérer tous les formats de assigned_month pour cette ville
    all_assigned_months = await db.visitors.distinct("assigned_month", {"city": ville})
    
    # Filtrer ceux qui correspondent au mois
    matching_months = [m for m in all_assigned_months if m and (
        m.endswith(f"-{bergerie_month_normalized}") or
        m.endswith(f"-{month_int}") or
        m == bergerie_month_normalized or
        m == str(month_int)
    )]
    
    # Compter les visiteurs pour chaque pattern
    counts = {}
    for month_pattern in matching_months:
        count = await db.visitors.count_documents({"city": ville, "assigned_month": month_pattern})
        counts[month_pattern] = count
    
    # Essayer la regex aussi
    regex_patterns = [
        f"-{bergerie_month_normalized}$",
        f"-{month_int}$" if month_int < 10 else None,
        f"^{bergerie_month_normalized}$",
        f"^{month_int}$" if month_int < 10 else None,
    ]
    regex_patterns = [p for p in regex_patterns if p]
    regex_combined = "|".join(regex_patterns)
    
    regex_count = await db.visitors.count_documents({
        "city": ville,
        "assigned_month": {"$regex": regex_combined}
    })
    
    return {
        "ville": ville,
        "bergerie_month": bergerie_month,
        "bergerie_month_normalized": bergerie_month_normalized,
        "all_assigned_months": all_assigned_months,
        "matching_months": matching_months,
        "counts_by_pattern": counts,
        "regex_combined": regex_combined,
        "regex_total_count": regex_count
    }

@router.get("/debug/visitors-by-user")
async def debug_visitors_by_user(current_user: dict = Depends(get_current_user)):
    """Debug endpoint pour voir quels visiteurs un utilisateur peut voir"""
    query = {}
    
    # Apply same logic as /visitors endpoint
    if current_user["role"] in ["super_admin", "pasteur"]:
        query = {}
    else:
        query = {"city": current_user["city"]}
    
    query["tracking_stopped"] = False
    query["deleted"] = {"$ne": True}
    
    # Filter by role and permissions
    if current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        permissions = current_user.get("permissions") or {}
        user_assigned_month = current_user.get("assigned_month")
        
        if user_assigned_month and not permissions.get("can_view_all_months", False):
            months_list = [m.strip() for m in user_assigned_month.split(',')]
            if len(months_list) > 1:
                query["assigned_month"] = {"$in": months_list}
            else:
                month_part = user_assigned_month.split("-")[-1] if "-" in user_assigned_month else user_assigned_month
                query["assigned_month"] = {"$regex": f"-{month_part}$"}
    
    # Get visitors
    visitors = await db.visitors.find(query, {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "assigned_month": 1, "city": 1}).to_list(500)
    
    # Get all unique assigned_months in the city
    all_months = await db.visitors.distinct("assigned_month", {"city": current_user.get("city", "")})
    
    return {
        "user_info": {
            "username": current_user.get("username"),
            "role": current_user.get("role"),
            "city": current_user.get("city"),
            "assigned_month": current_user.get("assigned_month"),
            "permissions": current_user.get("permissions")
        },
        "query_used": str(query),
        "visitors_count": len(visitors),
        "visitors_sample": visitors[:10],
        "all_months_in_city": sorted(all_months) if all_months else []
    }

@router.post("/admin/fix-visitors-assigned-month")
async def fix_visitors_assigned_month(
    target_month: str,
    visitor_ids: List[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """
    Corriger le assigned_month des visiteurs pour qu'ils apparaissent dans la liste d'un berger.
    - target_month: le mois cible au format "YYYY-MM" (ex: "2024-09")
    - visitor_ids: liste optionnelle d'IDs de visiteurs à corriger. Si vide, corrige tous les visiteurs
                   de la ville qui ont été créés après le 1er du mois cible mais ont un mauvais assigned_month
    """
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Only super_admin or pasteur can fix visitors")
    
    # Validate target_month format
    if not target_month or "-" not in target_month:
        raise HTTPException(status_code=400, detail="target_month must be in YYYY-MM format (e.g., 2024-09)")
    
    city = current_user.get("city")
    
    if visitor_ids:
        # Fix specific visitors
        query = {"id": {"$in": visitor_ids}}
        if city:
            query["city"] = city
    else:
        # Fix all visitors in the city that don't have the target_month
        # but were likely intended for this month
        month_part = target_month.split("-")[1]  # Extract "09" from "2024-09"
        query = {
            "city": city,
            "assigned_month": {"$not": {"$regex": f"-{month_part}$"}}
        }
    
    # Update visitors
    result = await db.visitors.update_many(
        query,
        {"$set": {"assigned_month": target_month}}
    )
    
    return {
        "message": f"{result.modified_count} visiteurs mis à jour avec assigned_month = {target_month}",
        "modified_count": result.modified_count
    }

@router.get("/admin/visitors-without-match/{month}")
async def get_visitors_without_match(
    month: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Trouver les visiteurs qui ne correspondent pas à un mois donné.
    month: le mois au format "MM" (ex: "09" pour septembre)
    """
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Only super_admin or pasteur can view this")
    
    city = current_user.get("city")
    
    # Find visitors that DON'T end with this month
    query = {
        "city": city,
        "assigned_month": {"$not": {"$regex": f"-{month.zfill(2)}$"}},
        "deleted": {"$ne": True}
    }
    
    visitors = await db.visitors.find(query, {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "assigned_month": 1, "created_at": 1}).to_list(500)
    
    return {
        "month_searched": month,
        "visitors_not_matching": len(visitors),
        "visitors": visitors[:50]  # Limit to 50 for display
    }

