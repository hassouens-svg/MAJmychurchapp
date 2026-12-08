"""
Journal de l'application, consultable par le compte superadmin :
connexions (porte d'entrée et comptes) et modifications (ajout, changement, suppression).

Le contenu des fiches n'est jamais enregistré : seulement qui (type d'accès, ville, compte), quoi (action, module) et quand.
Les entrées de plus de 180 jours sont supprimées automatiquement.
"""
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import APIRouter, Depends, Request

from utils.auth import ALGORITHM, SECRET_KEY, require_account, verify_gate_token
from utils.database import db

router = APIRouter()
CONSERVATION_JOURS = 180
_IGNORES = ("/api/gate/", "/api/auth/login", "/api/auth/connexion-site", "/api/imports/", "/api/journaux")
_ACTIONS = {"POST": "ajout", "PUT": "modification", "PATCH": "modification", "DELETE": "suppression"}


def _auteur(request: Request) -> dict:
    """Qui fait la requête, d'après son jeton (sans accès à la base)."""
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    if not token:
        return {"acces": "public"}
    gate = verify_gate_token(token)
    if gate and gate.get("s") == "compte":
        return {"acces": "compte", "compte_id": gate.get("u"), "role": gate.get("r"), "ville": gate.get("v")}
    if gate:
        return {"acces": gate.get("s") or "complet", "ville": gate.get("v")}
    try:
        p = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return {"acces": "compte", "compte_id": p.get("sub"), "role": p.get("role"), "ville": p.get("city")}
    except jwt.InvalidTokenError:
        return {"acces": "inconnu"}


def _module(chemin: str) -> str:
    parts = [p for p in chemin.split("/") if p and p != "api"]
    return parts[0] if parts else ""


async def ecrire(entree: dict):
    try:
        doc = {"id": str(uuid.uuid4()), "le": datetime.now(timezone.utc).isoformat(), **entree}
        await db.journal.insert_one(doc)
    except Exception:  # le journal ne doit jamais faire échouer une action
        pass


async def journaliser_requete(request: Request, statut: int):
    """Appelé par le middleware du serveur après chaque requête d'écriture."""
    chemin = request.url.path
    if request.method not in _ACTIONS or not chemin.startswith("/api/") or chemin.startswith(_IGNORES):
        return
    await ecrire({"type": _ACTIONS[request.method], "methode": request.method, "chemin": chemin,
                  "module": _module(chemin), "statut": statut, **_auteur(request)})


@router.get("/journaux")
async def lire_journaux(type: Optional[str] = None, acces: Optional[str] = None, ville: Optional[str] = None,
                        jours: int = 30, limite: int = 500, user: dict = Depends(require_account("super_admin"))):
    maintenant = datetime.now(timezone.utc)
    # Ménage : on ne garde que les 180 derniers jours
    await db.journal.delete_many({"le": {"$lt": (maintenant - timedelta(days=CONSERVATION_JOURS)).isoformat()}})
    q = {"le": {"$gte": (maintenant - timedelta(days=max(1, min(jours, CONSERVATION_JOURS)))).isoformat()}}
    if type:
        q["type"] = type
    if acces:
        q["acces"] = acces
    if ville:
        q["ville"] = ville
    entrees = await db.journal.find(q, {"_id": 0}).sort("le", -1).to_list(max(1, min(limite, 2000)))
    # Nom des comptes (superadmin et comptes créés par lui)
    ids = {e.get("compte_id") for e in entrees if e.get("compte_id")}
    noms = {}
    if ids:
        for u in await db.users.find({"id": {"$in": list(ids)}}, {"_id": 0, "id": 1, "username": 1}).to_list(None):
            noms[u["id"]] = u.get("username")
    for e in entrees:
        if e.get("compte_id"):
            e["compte"] = noms.get(e["compte_id"])
    return entrees
