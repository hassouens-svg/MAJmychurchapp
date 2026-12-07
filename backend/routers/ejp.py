"""EJP - Église des Jeunes Prodiges"""
from fastapi import APIRouter, HTTPException, Depends, status, Body, Request, Header, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse, Response
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta
import re
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from utils.database import db
from utils.auth import get_current_user, is_super_admin, is_superviseur, hash_password, verify_password, create_access_token, security
import uuid
from uuid import uuid4
import urllib.parse
import logging
from pathlib import Path
import io
logger = logging.getLogger(__name__)


router = APIRouter()

# ==================== EJP - ÉGLISE DES JEUNES PRODIGES ====================

import os
import shutil
from fastapi import UploadFile, File, Form  # noqa: F811
from fastapi.responses import FileResponse as _FR  # noqa: F811

# Créer le dossier pour les audios EJP si n'existe pas
EJP_AUDIO_DIR = "/app/backend/ejp_audios"
os.makedirs(EJP_AUDIO_DIR, exist_ok=True)


@router.get("/ejp/cultes")
async def get_ejp_cultes():
    """Récupérer la liste des cultes EJP"""
    cultes = await db.ejp_cultes.find({}, {"_id": 0}).sort("date", -1).to_list(100)
    return cultes


@router.post("/ejp/cultes")
async def add_ejp_culte(
    date: str = Form(...),
    titre: str = Form(...),
    orateur: str = Form(...),
    audio: UploadFile = File(...)
):
    """Ajouter un culte EJP avec audio"""
    culte_id = str(uuid.uuid4())
    
    # Sauvegarder le fichier audio
    file_extension = audio.filename.split('.')[-1] if '.' in audio.filename else 'mp3'
    audio_filename = f"{culte_id}.{file_extension}"
    audio_path = os.path.join(EJP_AUDIO_DIR, audio_filename)
    
    # Save audio file
    content = await audio.read()
    import pathlib
    pathlib.Path(audio_path).write_bytes(content)
    
    # Enregistrer en BDD
    culte_data = {
        "id": culte_id,
        "date": date,
        "titre": titre,
        "orateur": orateur,
        "audio_filename": audio_filename,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.ejp_cultes.insert_one(culte_data)
    
    return {"id": culte_id, "message": "Culte ajouté avec succès"}


@router.get("/ejp/cultes/{culte_id}/audio")
@router.head("/ejp/cultes/{culte_id}/audio")
async def get_ejp_culte_audio(culte_id: str, request: Request):
    """Récupérer l'audio d'un culte EJP avec support Range Requests pour mobile Safari/iOS"""
    # Get Range header from request directly (avoid naming conflict)
    range_header = request.headers.get("range")
    
    culte = await db.ejp_cultes.find_one({"id": culte_id}, {"_id": 0})
    if not culte:
        raise HTTPException(status_code=404, detail="Culte non trouvé")
    
    audio_filename = culte.get("audio_filename", "")
    audio_path = os.path.join(EJP_AUDIO_DIR, audio_filename)
    if not os.path.exists(audio_path):
        raise HTTPException(status_code=404, detail="Fichier audio non trouvé")
    
    # Déterminer le type MIME selon l'extension
    extension = audio_filename.split('.')[-1].lower() if '.' in audio_filename else 'mp3'
    media_types = {
        'mp3': 'audio/mpeg',
        'wav': 'audio/wav',
        'ogg': 'audio/ogg',
        'm4a': 'audio/mp4',
        'aac': 'audio/aac',
        'flac': 'audio/flac'
    }
    media_type = media_types.get(extension, 'audio/mpeg')
    
    file_size = os.path.getsize(audio_path)
    
    # Get origin for CORS
    origin = request.headers.get("origin", "*")
    
    # Headers communs pour CORS et mobile - CRITICAL for Safari iOS
    common_headers = {
        "Accept-Ranges": "bytes",
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Range, Content-Type, Accept, Origin",
        "Access-Control-Expose-Headers": "Content-Range, Content-Length, Accept-Ranges, Content-Type",
        "Cache-Control": "public, max-age=3600",
        "Content-Type": media_type,
    }
    
    # Handle HEAD request - Safari often sends this first
    if request.method == "HEAD":
        return Response(
            content=b"",
            status_code=200,
            headers={
                **common_headers,
                "Content-Length": str(file_size),
            }
        )
    
    # Support pour Range Requests (essentiel pour mobile iOS/Android)
    if range_header:
        # Parse Range header: "bytes=0-1023" ou "bytes=0-"
        range_match = re.match(r'bytes=(\d+)-(\d*)', range_header)
        if range_match:
            start = int(range_match.group(1))
            end = int(range_match.group(2)) if range_match.group(2) else file_size - 1
            
            # Limiter end à la taille du fichier
            end = min(end, file_size - 1)
            
            # Safari sometimes requests bytes=0- to test, return small chunk
            if not range_match.group(2):
                # Return first 1MB chunk or rest of file if smaller
                end = min(start + 1024 * 1024, file_size - 1)
            
            length = end - start + 1
            
            # Lire la portion du fichier
            with open(audio_path, 'rb') as f:
                f.seek(start)
                data = f.read(length)
            
            headers = {
                **common_headers,
                "Content-Range": f"bytes {start}-{end}/{file_size}",
                "Content-Length": str(length),
            }
            
            return Response(
                content=data,
                status_code=206,  # Partial Content
                headers=headers,
                media_type=media_type
            )
    
    # Pas de Range header - retourner le fichier complet
    # For very large files, Safari might still need streaming
    return FileResponse(
        audio_path, 
        media_type=media_type,
        headers={
            **common_headers,
            "Content-Length": str(file_size),
        }
    )


@router.delete("/ejp/cultes/{culte_id}")
async def delete_ejp_culte(culte_id: str):
    """Supprimer un culte EJP"""
    culte = await db.ejp_cultes.find_one({"id": culte_id}, {"_id": 0})
    if culte:
        # Supprimer le fichier audio
        audio_path = os.path.join(EJP_AUDIO_DIR, culte.get("audio_filename", ""))
        if os.path.exists(audio_path):
            os.remove(audio_path)
        
        await db.ejp_cultes.delete_one({"id": culte_id})
    
    return {"message": "Culte supprimé"}


@router.get("/ejp/planning-exhortation")
async def get_ejp_planning():
    """Récupérer le planning des exhortations EJP"""
    planning = await db.ejp_planning_exhortation.find({}, {"_id": 0}).sort("date", 1).to_list(100)
    return planning


@router.post("/ejp/planning-exhortation")
async def add_ejp_exhortation(data: dict):
    """Ajouter une exhortation au planning"""
    exhortation_id = str(uuid.uuid4())
    
    exhortation_data = {
        "id": exhortation_id,
        "date": data.get("date"),
        "exhortateur": data.get("exhortateur"),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.ejp_planning_exhortation.insert_one(exhortation_data)
    
    return {"id": exhortation_id, "message": "Exhortation ajoutée"}


@router.put("/ejp/planning-exhortation/{exhortation_id}")
async def update_ejp_exhortation(exhortation_id: str, data: dict):
    """Modifier une exhortation"""
    await db.ejp_planning_exhortation.update_one(
        {"id": exhortation_id},
        {"$set": {
            "date": data.get("date"),
            "exhortateur": data.get("exhortateur"),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"message": "Exhortation modifiée"}


@router.delete("/ejp/planning-exhortation/{exhortation_id}")
async def delete_ejp_exhortation(exhortation_id: str):
    """Supprimer une exhortation"""
    await db.ejp_planning_exhortation.delete_one({"id": exhortation_id})
    return {"message": "Exhortation supprimée"}


