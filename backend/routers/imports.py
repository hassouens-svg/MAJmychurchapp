"""
Dépôt de gros fichiers (export de l'ancienne application, archives…) sans limite de taille.

Le navigateur découpe le fichier en morceaux et envoie chaque morceau directement au stockage Supabase
(seau privé « imports ») grâce à une URL signée à usage unique : la clé secrète reste sur le serveur
et la limite de taille des requêtes Vercel ne s'applique pas. Réservé au compte super administrateur.
"""
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from utils.auth import require_account
from utils.database import db

router = APIRouter()

BUCKET = "imports"
CHUNK_SIZE = 20 * 1024 * 1024  # 20 Mo, sous la limite par fichier de Supabase (50 Mo en offre gratuite)
superadmin = require_account("super_admin")


def _storage():
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = (os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not url or not key:
        raise HTTPException(status_code=503, detail="Stockage Supabase non configuré sur le serveur.")
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {key}"
    return url + "/storage/v1", headers


async def _ensure_bucket(client, base, headers):
    r = await client.get(f"{base}/bucket/{BUCKET}", headers=headers)
    if r.status_code == 200:
        return
    r = await client.post(f"{base}/bucket", headers=headers, json={"id": BUCKET, "name": BUCKET, "public": False})
    if r.status_code >= 400 and "already exists" not in r.text.lower():
        raise HTTPException(status_code=502, detail=f"Création du stockage impossible : {r.text[:200]}")


class Demarrage(BaseModel):
    nom: str
    taille: int
    type: Optional[str] = None


@router.post("/imports/demarrer")
async def demarrer(data: Demarrage, user: dict = Depends(superadmin)):
    if data.taille <= 0:
        raise HTTPException(status_code=400, detail="Fichier vide.")
    base, headers = _storage()
    async with httpx.AsyncClient(timeout=30) as client:
        await _ensure_bucket(client, base, headers)
    nom = re.sub(r"[^A-Za-z0-9._-]+", "_", data.nom)[:120] or "fichier"
    doc = {
        "id": str(uuid.uuid4()),
        "nom": data.nom,
        "nom_stockage": nom,
        "taille": data.taille,
        "type": data.type,
        "taille_morceau": CHUNK_SIZE,
        "morceaux": (data.taille + CHUNK_SIZE - 1) // CHUNK_SIZE,
        "statut": "en_cours",
        "par": user.get("username"),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.imports_fichiers.insert_one(dict(doc))
    return doc


@router.post("/imports/{import_id}/morceau/{numero}")
async def lien_morceau(import_id: str, numero: int, user: dict = Depends(superadmin)):
    imp = await db.imports_fichiers.find_one({"id": import_id}, {"_id": 0})
    if not imp:
        raise HTTPException(status_code=404, detail="Envoi introuvable.")
    if numero < 0 or numero >= imp["morceaux"]:
        raise HTTPException(status_code=400, detail="Numéro de morceau invalide.")
    base, headers = _storage()
    path = f"{import_id}/{imp['nom_stockage']}.part{numero:05d}"
    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(f"{base}/object/upload/sign/{BUCKET}/{path}", headers={**headers, "x-upsert": "true"}, json={})
    if r.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"Lien d'envoi impossible : {r.text[:200]}")
    return {"url": base + r.json()["url"]}


@router.post("/imports/{import_id}/terminer")
async def terminer(import_id: str, user: dict = Depends(superadmin)):
    imp = await db.imports_fichiers.find_one({"id": import_id}, {"_id": 0})
    if not imp:
        raise HTTPException(status_code=404, detail="Envoi introuvable.")
    base, headers = _storage()
    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(f"{base}/object/list/{BUCKET}", headers=headers,
                              json={"prefix": f"{import_id}/", "limit": 10000})
    recus = r.json() if r.status_code == 200 else []
    total = sum((o.get("metadata") or {}).get("size", 0) for o in recus)
    complet = len(recus) == imp["morceaux"] and total == imp["taille"]
    statut = "recu" if complet else "incomplet"
    await db.imports_fichiers.update_one({"id": import_id}, {"$set": {
        "statut": statut, "morceaux_recus": len(recus), "taille_recue": total,
        "termine_le": datetime.now(timezone.utc).isoformat()}})
    if not complet:
        raise HTTPException(status_code=409, detail=f"Fichier incomplet : {len(recus)}/{imp['morceaux']} morceaux reçus.")
    return {"statut": statut, "morceaux": len(recus), "taille": total}


@router.get("/imports")
async def liste(user: dict = Depends(superadmin)):
    items = await db.imports_fichiers.find({}, {"_id": 0}).to_list(None)
    return sorted(items, key=lambda x: x.get("created_at", ""), reverse=True)
