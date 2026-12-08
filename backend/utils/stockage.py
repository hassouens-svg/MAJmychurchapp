"""
Photos stockées dans Supabase Storage (seau public « photos ») au lieu d'être collées dans la base.

Une photo envoyée sous forme « data:image/…;base64,… » est déposée dans le seau sous un nom aléatoire,
et seule son adresse est enregistrée. Sans stockage configuré (développement), la photo est gardée telle quelle.
"""
import base64
import logging
import os
import re
import uuid

import httpx

logger = logging.getLogger(__name__)
BUCKET = "photos"
_DATA_URL = re.compile(r"^data:(image/(?:jpeg|jpg|png|webp|gif));base64,(.+)$", re.S)
_EXT = {"image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}


def _config():
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = (os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not url or not key:
        return None
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {key}"
    return url, headers


async def _ensure_bucket(client, url, headers):
    r = await client.get(f"{url}/storage/v1/bucket/{BUCKET}", headers=headers)
    if r.status_code == 200:
        return
    await client.post(f"{url}/storage/v1/bucket", headers=headers,
                      json={"id": BUCKET, "name": BUCKET, "public": True, "file_size_limit": 10 * 1024 * 1024})


async def photos_vers_stockage(photos, dossier: str):
    """Remplace chaque photo « data: » par l'adresse publique du fichier déposé. Les adresses déjà stockées restent."""
    if not photos or not any(isinstance(p, str) and p.startswith("data:") for p in photos):
        return photos
    conf = _config()
    if not conf:
        return photos
    url, headers = conf
    resultat = []
    async with httpx.AsyncClient(timeout=60) as client:
        await _ensure_bucket(client, url, headers)
        for p in photos:
            m = _DATA_URL.match(p) if isinstance(p, str) else None
            if not m:
                resultat.append(p)
                continue
            mime = m.group(1)
            chemin = f"{dossier}/{uuid.uuid4().hex}.{_EXT[mime]}"
            r = await client.post(f"{url}/storage/v1/object/{BUCKET}/{chemin}", content=base64.b64decode(m.group(2)),
                                  headers={**headers, "Content-Type": mime, "Cache-Control": "max-age=31536000"})
            if r.status_code >= 300:
                logger.warning("Dépôt de photo refusé (%s) : %s", r.status_code, r.text[:200])
                resultat.append(p)
            else:
                resultat.append(f"{url}/storage/v1/object/public/{BUCKET}/{chemin}")
    return resultat
