"""MPI - Ministère de la Prière et de l'Intercession"""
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


router = APIRouter()

# ============== MPI - Ministère de la Prière et de l'Intercession ==============

@router.get("/mpi/programmes")
async def get_mpi_programmes():
    """Récupérer tous les programmes de prière"""
    try:
        programmes = await db.mpi_programmes.find({}, {"_id": 0}).to_list(100)
        return {"programmes": programmes}
    except Exception as e:
        logger.error(f"Erreur get_mpi_programmes: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/mpi/programmes")
async def create_mpi_programme(data: dict):
    """Créer un nouveau programme de prière"""
    try:
        programme = {
            "id": str(uuid.uuid4()),
            "nom": data.get("nom", ""),
            "departement": data.get("departement", ""),
            "duree": data.get("duree", ""),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.mpi_programmes.insert_one(programme.copy())
        
        return {"message": "Programme créé", "id": programme["id"], "programme": programme}
    except Exception as e:
        logger.error(f"Erreur create_mpi_programme: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/mpi/programmes/{programme_id}")
async def delete_mpi_programme(programme_id: str):
    """Supprimer un programme de prière"""
    try:
        await db.mpi_planning.delete_many({"programme_id": programme_id})
        
        result = await db.mpi_programmes.delete_one({"id": programme_id})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Programme non trouvé")
        
        return {"message": "Programme supprimé"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur delete_mpi_programme: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/mpi/programmes/{programme_id}/planning")
async def get_mpi_planning(programme_id: str):
    """Récupérer le planning d'un programme"""
    try:
        planning_doc = await db.mpi_planning.find_one(
            {"programme_id": programme_id},
            {"_id": 0}
        )
        
        return {"planning": planning_doc.get("slots", {}) if planning_doc else {}}
    except Exception as e:
        logger.error(f"Erreur get_mpi_planning: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/mpi/programmes/{programme_id}/planning")
async def update_mpi_planning(programme_id: str, data: dict):
    """Mettre à jour un créneau du planning"""
    try:
        week_num = data.get("weekNum")
        slot = data.get("slot")
        
        planning_doc = await db.mpi_planning.find_one({"programme_id": programme_id})
        
        if planning_doc:
            slots = planning_doc.get("slots", {})
            if slot:
                slots[str(week_num)] = slot
            else:
                slots.pop(str(week_num), None)
            
            await db.mpi_planning.update_one(
                {"programme_id": programme_id},
                {"$set": {"slots": slots, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        else:
            slots = {}
            if slot:
                slots[str(week_num)] = slot
            
            await db.mpi_planning.insert_one({
                "programme_id": programme_id,
                "slots": slots,
                "created_at": datetime.now(timezone.utc).isoformat()
            })
        
        return {"message": "Planning mis à jour"}
    except Exception as e:
        logger.error(f"Erreur update_mpi_planning: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# ============= MPI CHAINE DE PRIERE PAR FAMILLE DE DISCIPLE =============

@router.get("/mpi/chaine-priere/{famille_id}")
async def get_chaine_priere_famille(famille_id: str, weekend: str = None, type_priere: str = None):
    """Récupérer le planning de chaîne/tour de prière pour une famille de disciple"""
    try:
        query = {"famille_disciple_id": famille_id}
        if weekend:
            query["weekend_start"] = weekend
        if type_priere:
            query["type_priere"] = type_priere
        
        planning = await db.mpi_chaine_priere.find(query, {"_id": 0}).to_list(500)
        return {"planning": planning}
    except Exception as e:
        logger.error(f"Erreur get_chaine_priere: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/mpi/all-planning/{ville}")
async def get_all_planning_ville(ville: str, type_priere: str = None, weekend: str = None):
    """Récupérer tous les plannings d'une ville, avec filtres optionnels"""
    try:
        decoded_ville = urllib.parse.unquote(ville)
        query = {}
        if type_priere:
            query["type_priere"] = type_priere
        if weekend:
            query["weekend_start"] = weekend
            
        planning = await db.mpi_chaine_priere.find(query, {"_id": 0}).to_list(1000)
        return {"planning": planning}
    except Exception as e:
        logger.error(f"Erreur get_all_planning_ville: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/mpi/chaine-priere/slot")
async def add_chaine_priere_slot(data: dict):
    """Ajouter un créneau de chaîne de prière"""
    try:
        from uuid import uuid4
        
        slot = {
            "id": str(uuid4()),
            "famille_disciple_id": data.get("famille_disciple_id"),
            "famille_disciple_nom": data.get("famille_disciple_nom"),
            "responsable_famille": data.get("responsable_famille"),
            "groupe_disciple_id": data.get("groupe_disciple_id"),
            "groupe_disciple_nom": data.get("groupe_disciple_nom"),
            "conducteur": data.get("conducteur"),
            "horaire": data.get("horaire"),
            "heure_debut": data.get("heure_debut"),
            "heure_fin": data.get("heure_fin"),
            "duree": data.get("duree", "30 min"),
            "sujet": data.get("sujet", ""),
            "type_priere": data.get("type_priere", "chaine"),
            "weekend_start": data.get("weekend_start"),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.mpi_chaine_priere.insert_one(slot.copy())
        return {"message": "Créneau ajouté", "slot": slot}
    except Exception as e:
        logger.error(f"Erreur add_chaine_priere_slot: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/mpi/chaine-priere/slot/{slot_id}")
async def delete_chaine_priere_slot(slot_id: str):
    """Supprimer un créneau de chaîne de prière"""
    try:
        result = await db.mpi_chaine_priere.delete_one({"id": slot_id})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Créneau non trouvé")
        return {"message": "Créneau supprimé"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur delete_chaine_priere_slot: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/mpi/chaine-priere/slot/{slot_id}")
async def update_chaine_priere_slot(slot_id: str, data: dict):
    """Modifier un créneau de chaîne de prière"""
    try:
        update_data = {
            "groupe_disciple_id": data.get("groupe_disciple_id"),
            "groupe_disciple_nom": data.get("groupe_disciple_nom"),
            "conducteur": data.get("conducteur"),
            "horaire": data.get("horaire"),
            "heure_debut": data.get("heure_debut"),
            "heure_fin": data.get("heure_fin"),
            "duree": data.get("duree"),
            "sujet": data.get("sujet"),
            "sujet_image": data.get("sujet_image"),
            "type_priere": data.get("type_priere"),
            "weekend_start": data.get("weekend_start"),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        update_data = {k: v for k, v in update_data.items() if v is not None}
        
        result = await db.mpi_chaine_priere.update_one(
            {"id": slot_id},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Créneau non trouvé")
        
        return {"message": "Créneau modifié"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur update_chaine_priere_slot: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/mpi/weekends-disponibles/{ville}")
async def get_weekends_disponibles(ville: str, type_priere: str = "chaine"):
    """Récupérer la liste des weekends qui ont des plannings"""
    try:
        decoded_ville = urllib.parse.unquote(ville)
        
        pipeline = [
            {"$match": {"type_priere": type_priere}},
            {"$group": {"_id": "$weekend_start"}},
            {"$sort": {"_id": -1}},
            {"$limit": 52}
        ]
        
        results = await db.mpi_chaine_priere.aggregate(pipeline).to_list(52)
        weekends = [r["_id"] for r in results if r["_id"]]
        
        return {"weekends": weekends}
    except Exception as e:
        logger.error(f"Erreur get_weekends_disponibles: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))



# ==================== STATS PRIÈRES ====================

@router.post("/mpi/stats-prieres")
async def save_stats_prieres(data: dict):
    """Enregistrer les stats de prière pour un mois"""
    try:
        ville = data.get("ville")
        annee = data.get("annee")
        mois = data.get("mois")
        tour_heures = data.get("tour_heures", 0)
        chaine_heures = data.get("chaine_heures", 0)
        creneaux_tour_ok = data.get("creneaux_tour_ok", False)
        creneaux_chaine_ok = data.get("creneaux_chaine_ok", False)
        commentaire = data.get("commentaire", "")
        
        if not ville or not annee or not mois:
            raise HTTPException(status_code=400, detail="ville, annee et mois requis")
        
        doc_id = f"{ville}_{annee}_{mois}"
        
        update_data = {
            "doc_id": doc_id,
            "ville": ville,
            "annee": annee,
            "mois": mois,
            "tour_heures": float(tour_heures),
            "chaine_heures": float(chaine_heures),
            "total_heures": float(tour_heures) + float(chaine_heures),
            "semaines": data.get("semaines", []),
            "creneaux_tour_ok": creneaux_tour_ok,
            "creneaux_chaine_ok": creneaux_chaine_ok,
            "commentaire": commentaire,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        existing = await db.mpi_stats_prieres.find_one({"doc_id": doc_id})
        if existing:
            await db.mpi_stats_prieres.update_one({"doc_id": doc_id}, {"$set": update_data})
        else:
            update_data["id"] = str(uuid4())
            update_data["created_at"] = datetime.now(timezone.utc).isoformat()
            await db.mpi_stats_prieres.insert_one(update_data)
        
        return {"message": "Stats enregistrées"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur save_stats_prieres: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/mpi/stats-prieres/{ville}")
async def get_stats_prieres(ville: str, annee: Optional[int] = None):
    """Récupérer les stats de prière par ville et année"""
    try:
        decoded_ville = urllib.parse.unquote(ville)
        query = {"ville": decoded_ville}
        if annee:
            query["annee"] = annee
        stats = await db.mpi_stats_prieres.find(query, {"_id": 0}).sort("mois", 1).to_list(100)
        return {"stats": stats}
    except Exception as e:
        logger.error(f"Erreur get_stats_prieres: {str(e)}")
        return {"stats": []}
