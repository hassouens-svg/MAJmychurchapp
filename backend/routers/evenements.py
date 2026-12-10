"""
Événements de l'église, venant de l'application My Events Church (projet « Event Hub Pro »).

- L'Hyper Admin couple chaque église de MyChurchApp à une ou plusieurs organisations de My Events Church
  (champ « mec_orgs » de sa fiche dans le registre).
- Tout le monde voit les événements publiés et le planning de ces organisations (carte « Événements » de l'accueil).
- L'Administrateur de l'église se connecte avec un compte My Events Church pour créer des événements et des activités
  du planning. Le jeton My Events Church reste dans son navigateur ; il n'est jamais enregistré ici.

La clé de l'API (MEC_API_KEY) est une variable d'environnement, jamais dans le code.
"""
import os
import re
import time
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from utils.auth import require_account
from utils.eglises import code_courant, lire_eglise

router = APIRouter()
ADMIN = require_account("super_admin")

MEC_API_URL = os.environ.get("MEC_API_URL", "https://lyqnovtzfotkrawhlskj.supabase.co/functions/v1/church-api")
MEC_SITE_URL = os.environ.get("MEC_SITE_URL", "")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_CACHE: dict = {}
CACHE_S = 300


def configure() -> bool:
    return bool(os.environ.get("MEC_API_KEY"))


async def appel_mec(methode: str, action: str, params: Optional[dict] = None, corps: Optional[dict] = None,
                    jeton: Optional[str] = None):
    """Appel à l'API de My Events Church. Lève une HTTPException lisible en cas d'erreur."""
    if not configure():
        raise HTTPException(status_code=503, detail="La liaison avec My Events Church n'est pas encore configurée.")
    entetes = {"x-api-key": os.environ["MEC_API_KEY"], "Content-Type": "application/json"}
    if jeton:
        entetes["Authorization"] = f"Bearer {jeton}"
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.request(methode, MEC_API_URL, params={"action": action, **(params or {})},
                                     json=corps, headers=entetes)
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="My Events Church ne répond pas. Réessayez dans un instant.")
    try:
        data = r.json()
    except ValueError:
        data = {}
    if r.status_code >= 400:
        message = (data or {}).get("error") or (data or {}).get("message") or "Action refusée par My Events Church."
        statut = 401 if r.status_code == 401 and jeton else (r.status_code if r.status_code < 500 else 502)
        raise HTTPException(status_code=statut, detail=str(message)[:300])
    return data


async def orgs_couplees(code: Optional[str] = None) -> list:
    fiche = await lire_eglise(code or code_courant()) or {}
    return [o for o in (fiche.get("mec_orgs") or []) if isinstance(o, dict) and o.get("id")]


# ---------------------------------------------------------------- lecture (tout le monde)

@router.get("/evenements")
async def calendrier(debut: Optional[str] = None, fin: Optional[str] = None):
    """Événements publiés et planning des organisations My Events Church couplées à l'église."""
    orgs = await orgs_couplees()
    if not orgs or not configure():
        return {"couple": False, "organisations": [], "evenements": [], "planning": []}
    params = {k: v for k, v in (("from", debut), ("to", fin)) if v and _DATE.match(v)}
    cle = (code_courant(), tuple(o["id"] for o in orgs), tuple(sorted(params.items())))
    trouve = _CACHE.get(cle)
    if trouve and time.time() - trouve[0] < CACHE_S:
        return trouve[1]
    evenements, planning, organisations = [], [], []
    for o in orgs:
        try:
            d = await appel_mec("GET", "calendar", {"org": o["id"], **params})
        except HTTPException:
            continue
        org = d.get("organization") or {}
        nom = org.get("name") or o.get("nom") or ""
        organisations.append({"id": org.get("id") or o["id"], "nom": nom, "logo": org.get("logo_url"), "ville": org.get("city")})
        for e in d.get("events") or []:
            evenements.append({**e, "organisation": nom, "organisation_id": org.get("id") or o["id"]})
        for p in d.get("planning") or []:
            planning.append({**p, "organisation": nom, "organisation_id": org.get("id") or o["id"]})
    evenements.sort(key=lambda e: (e.get("event_date") or "", e.get("event_time") or ""))
    planning.sort(key=lambda p: p.get("activity_date") or "")
    rep = {"couple": True, "organisations": organisations, "evenements": evenements, "planning": planning,
           "site": MEC_SITE_URL}
    _CACHE[cle] = (time.time(), rep)
    return rep


def _vider_cache():
    _CACHE.clear()


# ---------------------------------------------------------------- Administrateur : compte My Events Church

class ConnexionMec(BaseModel):
    email: str
    mot_de_passe: str


def _session(d: dict, orgs: list) -> dict:
    org = d.get("organization") or None
    ids = {o["id"] for o in orgs}
    if not d.get("is_super_admin") and not (org and org.get("id") in ids):
        raise HTTPException(status_code=403, detail="Ce compte My Events Church n'appartient pas à une organisation couplée à votre église.")
    return {"access_token": d.get("access_token"), "refresh_token": d.get("refresh_token"), "expires_at": d.get("expires_at"),
            "utilisateur": d.get("user") or {}, "organisation": org, "super_admin": bool(d.get("is_super_admin"))}


@router.post("/evenements/connexion")
async def connexion(c: ConnexionMec, _: dict = Depends(ADMIN)):
    orgs = await orgs_couplees()
    if not orgs:
        raise HTTPException(status_code=400, detail="Votre église n'est pas encore couplée à My Events Church (Hyper Admin).")
    d = await appel_mec("POST", "login", corps={"email": c.email.strip(), "password": c.mot_de_passe})
    return _session(d, orgs)


class Rafraichir(BaseModel):
    refresh_token: str


@router.post("/evenements/rafraichir")
async def rafraichir(r: Rafraichir, _: dict = Depends(ADMIN)):
    d = await appel_mec("POST", "refresh", corps={"refresh_token": r.refresh_token})
    return _session(d, await orgs_couplees())


class NouvelElement(BaseModel):
    type: str  # « evenement » ou « planning »
    organisation_id: Optional[str] = None
    titre: str
    description: Optional[str] = None
    date: str
    date_fin: Optional[str] = None
    heure: Optional[str] = None
    lieu: Optional[str] = None
    ville: Optional[str] = None
    ministere: Optional[str] = None
    commentaire: Optional[str] = None


@router.post("/evenements")
async def creer(n: NouvelElement, x_mec_token: str = Header(""), _: dict = Depends(ADMIN)):
    if not x_mec_token:
        raise HTTPException(status_code=401, detail="Connectez-vous d'abord avec votre compte My Events Church.")
    orgs = await orgs_couplees()
    ids = [o["id"] for o in orgs]
    org = n.organisation_id if n.organisation_id in ids else (ids[0] if len(ids) == 1 else None)
    if not org:
        raise HTTPException(status_code=400, detail="Choisissez l'organisation My Events Church.")
    titre = (n.titre or "").strip()
    if not titre or not _DATE.match(n.date or "") or (n.date_fin and not _DATE.match(n.date_fin)):
        raise HTTPException(status_code=400, detail="Indiquez un titre et une date valide.")
    if n.type == "evenement":
        corps = {"organization_id": org, "title": titre[:200], "description": (n.description or "")[:4000] or None,
                 "event_date": n.date, "event_time": (n.heure or None), "location": (n.lieu or "")[:200] or None}
        d = await appel_mec("POST", "create_event", corps=corps, jeton=x_mec_token)
    elif n.type == "planning":
        corps = {"organization_id": org, "title": titre[:200], "description": (n.description or "")[:4000] or None,
                 "activity_date": n.date, "end_date": n.date_fin or None, "city": (n.ville or "")[:80] or None,
                 "ministry": (n.ministere or "")[:120] or None, "comment": (n.commentaire or "")[:1000] or None}
        d = await appel_mec("POST", "create_planning", corps=corps, jeton=x_mec_token)
    else:
        raise HTTPException(status_code=400, detail="Type inconnu.")
    _vider_cache()
    return {"ok": True, "element": d}


class Suppression(BaseModel):
    type: str
    id: str


@router.post("/evenements/supprimer")
async def supprimer(s: Suppression, x_mec_token: str = Header(""), _: dict = Depends(ADMIN)):
    if not x_mec_token:
        raise HTTPException(status_code=401, detail="Connectez-vous d'abord avec votre compte My Events Church.")
    action = {"evenement": "delete_event", "planning": "delete_planning"}.get(s.type)
    if not action:
        raise HTTPException(status_code=400, detail="Type inconnu.")
    await appel_mec("POST", action, corps={"id": s.id}, jeton=x_mec_token)
    _vider_cache()
    return {"ok": True}
