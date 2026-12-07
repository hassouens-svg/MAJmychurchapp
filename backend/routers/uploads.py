"""Uploads (visitor photos) + Berger presences"""
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.responses import FileResponse, Response
from utils.storage import save_image_upload, get_object
from typing import Optional
from datetime import datetime, timezone
from pydantic import BaseModel
from utils.database import db
from utils.auth import get_current_user
from uuid import uuid4
import logging
import os
import mimetypes
logger = logging.getLogger(__name__)

router = APIRouter()

@router.post("/visitors/upload-photo")
async def upload_visitor_photo(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Upload photo for a visitor"""
    filename = await save_image_upload(file, "visitor")
    return {"photo_url": f"/api/uploads/{filename}"}

@router.get("/uploads/{filename}")
async def get_uploaded_image(filename: str):
    """Serve uploaded images publicly (no authentication required)"""
    headers = {"Cache-Control": "public, max-age=31536000", "Access-Control-Allow-Origin": "*"}
    record = await db.files.find_one({"filename": filename, "is_deleted": False}, {"_id": 0})
    if record:
        data, content_type = get_object(record["storage_path"])
        return Response(content=data, media_type=record.get("content_type") or content_type, headers=headers)
    legacy_path = os.path.join("/app/backend/uploads", os.path.basename(filename))
    if not os.path.exists(legacy_path):
        raise HTTPException(status_code=404, detail="Image not found")
    mime_type, _ = mimetypes.guess_type(legacy_path)
    return FileResponse(legacy_path, media_type=mime_type or "image/jpeg", headers=headers)


# ==================== PRÉSENCE BERGERS ====================

class BergerPresence(BaseModel):
    berger_id: str
    date: str
    present: bool
    priere: bool = False
    commentaire: Optional[str] = None
    enregistre_par: str
    ville: str
    promo_name: Optional[str] = None
    noms_bergers: Optional[str] = None
    personnes_suivies: Optional[int] = None

class BergerPresenceBatch(BaseModel):
    presences: list[BergerPresence]

@router.post("/berger-presences/batch")
async def create_berger_presences_batch(
    batch: BergerPresenceBatch,
    current_user: dict = Depends(get_current_user)
):
    """Enregistrer plusieurs présences de bergers en une fois"""
    
    created_count = 0
    for presence in batch.presences:
        presence_data = presence.model_dump()
        presence_data["id"] = str(uuid4())
        presence_data["created_at"] = datetime.now(timezone.utc).isoformat()
        
        # Vérifier si une présence existe déjà pour ce berger à cette date
        existing = await db.berger_presences.find_one({
            "berger_id": presence.berger_id,
            "date": presence.date
        })
        
        if existing:
            # Mettre à jour
            await db.berger_presences.update_one(
                {"id": existing["id"]},
                {"$set": presence_data}
            )
        else:
            # Créer nouveau
            await db.berger_presences.insert_one(presence_data)
        
        created_count += 1
    
    return {"message": f"{created_count} présence(s) enregistrée(s)", "count": created_count}

@router.get("/berger-presences")
async def get_berger_presences(
    date: str,
    ville: str,
    current_user: dict = Depends(get_current_user)
):
    """Obtenir les présences des bergers pour une date donnée"""
    
    presences = await db.berger_presences.find({
        "date": date,
        "ville": ville
    }, {"_id": 0}).to_list(100)
    
    # Enrichir avec les noms des bergers et enregistreurs
    for presence in presences:
        # Chercher le berger
        berger = await db.users.find_one({"id": presence["berger_id"]}, {"_id": 0})
        if berger:
            presence["berger_name"] = berger.get("name", "Inconnu")
            presence["berger_email"] = berger.get("email", "")
        
        # Chercher l'enregistreur
        enregistreur = await db.users.find_one({"id": presence["enregistre_par"]}, {"_id": 0})
        if enregistreur:
            presence["enregistre_par_name"] = enregistreur.get("name", "Inconnu")
    
    return presences


@router.get("/berger-presences/latest")
async def get_latest_berger_presences(
    ville: str,
    current_user: dict = Depends(get_current_user)
):
    """Obtenir les dernières présences des bergers par promo pour pré-remplissage"""
    
    # Récupérer toutes les présences de cette ville, triées par date décroissante
    all_presences = await db.berger_presences.find({
        "ville": ville
    }, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    # Pour chaque promo, garder seulement la dernière présence
    latest_by_promo = {}
    for presence in all_presences:
        promo_name = presence.get("promo_name")
        if promo_name and promo_name not in latest_by_promo:
            latest_by_promo[promo_name] = presence
    
    return list(latest_by_promo.values())
