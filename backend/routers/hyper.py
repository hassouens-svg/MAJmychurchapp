"""
Espace Hyper Admin : pilotage de toutes les églises de la plateforme.

Connexion à part (identifiant et empreinte du mot de passe dans les variables d'environnement HYPER_EMAIL et
HYPER_PASSWORD_HASH, jamais dans le code). L'Hyper Admin peut :
- créer une église (ses tables sont neuves et séparées) avec son compte Administrateur ;
- activer / suspendre une église, activer / désactiver ses modules ;
- voir, créer, bloquer les comptes de chaque église et changer leur mot de passe ;
- ouvrir l'espace d'une église en tant qu'Administrateur.
L'église d'origine (ICC BFC-Italie) apparaît comme les autres, mais ne peut pas être suspendue.
"""
import asyncio
import hmac
import os
import re
import time
import unicodedata
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel

from models.schemas import User
from utils.auth import hash_password, read_gate, security, sign_gate, verify_password
from utils.database import db
from utils.eglises import (
    CODE_VALIDE, MODULES, PRINCIPALE, espace, identifiant_pris, lire_eglise, registre, toutes_les_eglises,
)

router = APIRouter()
SESSION_HYPER_MS = 8 * 3600 * 1000
# Comptes Administrateur d'une église ; les autres accès sont des Key Users et des STARS (routers/acces.py)
ROLES = ["super_admin", "pasteur"]
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


async def hyper(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    p = read_gate(credentials.credentials, "hyper")
    if not p:
        raise HTTPException(status_code=401, detail="Session Hyper Admin expirée. Reconnectez-vous.")
    return p


async def _noter(type_, **detail):
    async with registre():
        await db.journal.insert_one({"id": str(uuid.uuid4()), "le": datetime.now(timezone.utc).isoformat(), "type": type_, **detail})


# ---------------------------------------------------------------- connexion

class Connexion(BaseModel):
    email: str
    mot_de_passe: str


def identifiants_hyper(email: str, mot_de_passe: str) -> bool:
    attendu, empreinte = (os.environ.get("HYPER_EMAIL") or "").strip().lower(), os.environ.get("HYPER_PASSWORD_HASH") or ""
    ok = bool(attendu and empreinte) and hmac.compare_digest((email or "").strip().lower(), attendu)
    return verify_password(mot_de_passe, empreinte) if ok else False


def _session_gestion(code: str = PRINCIPALE) -> str:
    """Espace Gestion : session « Administrateur » d'une église (toutes les villes, tous les tableaux de bord)."""
    session = {"k": "session", "s": "complet", "h": 1, "exp": int(time.time() * 1000) + SESSION_HYPER_MS}
    if code != PRINCIPALE:
        session["t"] = code
    return sign_gate(session)


async def sessions_hyper() -> dict:
    """Connexion de l'Hyper Admin depuis la page d'accès de l'application : il choisit son espace."""
    await _noter("connexion", depuis="page_acces")
    return {"hyper": True,
            "token_technique": sign_gate({"k": "hyper", "exp": int(time.time() * 1000) + SESSION_HYPER_MS}),
            "token_gestion": _session_gestion()}


@router.post("/hyper/connexion")
async def connexion(c: Connexion):
    ok = identifiants_hyper(c.email, c.mot_de_passe)
    if not ok:
        await _noter("connexion_refusee")
        await asyncio.sleep(1)
        raise HTTPException(status_code=401, detail="Identifiant ou mot de passe incorrect.")
    await _noter("connexion")
    return {"token": sign_gate({"k": "hyper", "exp": int(time.time() * 1000) + SESSION_HYPER_MS})}


# ---------------------------------------------------------------- églises

def _code_depuis(nom: str) -> str:
    t = unicodedata.normalize("NFD", nom).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", t)[:12]


async def _stats(code: str) -> dict:
    async with espace(code):
        users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(None)
        villes = await db.cities.find({}, {"_id": 0, "name": 1}).to_list(None)
        return {
            "comptes": len(users), "villes": sorted(v.get("name") for v in villes if v.get("name")),
            "nouveaux_arrivants": await db.visitors.count_documents({"deleted": {"$ne": True}}),
            "stars": await db.stars.count_documents({}),
        }


@router.get("/hyper/modules")
async def modules(_: dict = Depends(hyper)):
    return [{"id": k, "label": v[0]} for k, v in MODULES.items()]


@router.get("/hyper/eglises")
async def eglises(_: dict = Depends(hyper)):
    liste = await toutes_les_eglises()
    stats = await asyncio.gather(*(_stats(e["id"]) for e in liste))
    return [{**e, **s} for e, s in zip(liste, stats)]


class NouvelleEglise(BaseModel):
    nom: str
    code: Optional[str] = None
    admin_identifiant: str
    admin_mot_de_passe: str
    villes: List[str] = []
    modules_off: List[str] = []


@router.post("/hyper/eglises")
async def creer_eglise(n: NouvelleEglise, _: dict = Depends(hyper)):
    nom = re.sub(r"\s+", " ", n.nom.strip())[:80]
    code = (n.code or _code_depuis(nom)).strip().lower()
    if not nom:
        raise HTTPException(status_code=400, detail="Donnez un nom à l'église.")
    if not CODE_VALIDE.match(code) or code == PRINCIPALE:
        raise HTTPException(status_code=400, detail="Code invalide : 2 à 12 lettres minuscules ou chiffres.")
    if any(e["id"] == code for e in await toutes_les_eglises()):
        raise HTTPException(status_code=400, detail="Ce code est déjà utilisé par une autre église.")
    ident = n.admin_identifiant.strip()
    if not _EMAIL.match(ident):
        raise HTTPException(status_code=400, detail="L'identifiant de l'Administrateur doit être une adresse e-mail.")
    if len(n.admin_mot_de_passe) < 8:
        raise HTTPException(status_code=400, detail="Mot de passe de l'Administrateur : 8 caractères minimum.")
    if await identifiant_pris(ident):
        raise HTTPException(status_code=400, detail="Cet identifiant est déjà utilisé dans une église.")
    villes = [re.sub(r"\s+", " ", v.strip())[:60] for v in n.villes if v.strip()]
    maintenant = datetime.now(timezone.utc).isoformat()
    async with registre():
        await db.eglises.insert_one({"id": code, "nom": nom, "actif": True, "modules_off": [m for m in n.modules_off if m in MODULES],
                                     "created_at": maintenant})
    async with espace(code):
        for v in villes:
            await db.cities.insert_one({"id": str(uuid.uuid4()), "name": v, "country": "", "created_at": maintenant})
        admin = User(username=ident, password=hash_password(n.admin_mot_de_passe), city=villes[0] if villes else "", role="super_admin")
        doc = admin.model_dump()
        doc["created_at"] = maintenant
        await db.users.insert_one(doc)
    await _noter("creation_eglise", code=code, nom=nom)
    return {"ok": True, "code": code}


class MajEglise(BaseModel):
    nom: Optional[str] = None
    actif: Optional[bool] = None
    modules_off: Optional[List[str]] = None
    mec_orgs: Optional[List[dict]] = None  # organisations My Events Church couplées : [{id, nom}]


@router.get("/hyper/mec/organisations")
async def organisations_mec(_: dict = Depends(hyper)):
    """Organisations de My Events Church, pour coupler une église."""
    from routers.evenements import appel_mec, configure
    if not configure():
        return {"configure": False, "organisations": []}
    d = await appel_mec("GET", "organizations")
    liste = d if isinstance(d, list) else (d.get("organizations") or d.get("data") or [])
    return {"configure": True, "organisations": [
        {"id": o.get("id"), "nom": o.get("name"), "slug": o.get("slug"), "ville": o.get("city"), "statut": o.get("status")}
        for o in liste if isinstance(o, dict) and o.get("id")]}


@router.put("/hyper/eglises/{code}")
async def maj_eglise(code: str, m: MajEglise, _: dict = Depends(hyper)):
    fiche = await lire_eglise(code)
    if code != PRINCIPALE and not fiche:
        raise HTTPException(status_code=404, detail="Église introuvable.")
    maj = {}
    if m.nom is not None and m.nom.strip():
        maj["nom"] = m.nom.strip()[:80]
    if m.actif is not None:
        if code == PRINCIPALE and not m.actif:
            raise HTTPException(status_code=400, detail="L'église d'origine ne peut pas être suspendue.")
        maj["actif"] = m.actif
    if m.modules_off is not None:
        maj["modules_off"] = [x for x in m.modules_off if x in MODULES]
    if m.mec_orgs is not None:
        maj["mec_orgs"] = [{"id": str(o["id"])[:64], "nom": str(o.get("nom") or "")[:120]}
                           for o in m.mec_orgs[:20] if isinstance(o, dict) and o.get("id")]
    async with registre():
        if fiche:
            await db.eglises.update_one({"id": code}, {"$set": maj})
        else:  # première modification de l'église d'origine : sa fiche est créée dans le registre
            await db.eglises.insert_one({"id": code, "nom": "ICC BFC-Italie", "actif": True, "modules_off": [], **maj})
    await _noter("modification_eglise", code=code, champs=sorted(maj))
    return {"ok": True}


# ---------------------------------------------------------------- comptes

async def _verifier_eglise(code: str):
    if code != PRINCIPALE and not await lire_eglise(code):
        raise HTTPException(status_code=404, detail="Église introuvable.")


@router.get("/hyper/comptes")
async def tous_les_comptes(_: dict = Depends(hyper)):
    resultat = []
    for e in await toutes_les_eglises():
        async with espace(e["id"]):
            for u in await db.users.find({}, {"_id": 0, "password": 0, "plain_password": 0}).to_list(None):
                resultat.append({"eglise": e["id"], "eglise_nom": e.get("nom"), "id": u.get("id"), "username": u.get("username"),
                                 "role": u.get("role"), "city": u.get("city"), "is_blocked": bool(u.get("is_blocked")),
                                 "created_at": u.get("created_at")})
    return resultat


class NouveauCompte(BaseModel):
    identifiant: str
    mot_de_passe: str
    role: str = "super_admin"
    ville: str = ""


@router.post("/hyper/eglises/{code}/comptes")
async def creer_compte(code: str, c: NouveauCompte, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    ident = c.identifiant.strip()
    if not ident or len(c.mot_de_passe) < 8:
        raise HTTPException(status_code=400, detail="Identifiant obligatoire, mot de passe de 8 caractères minimum.")
    if c.role not in ROLES:
        raise HTTPException(status_code=400, detail="Rôle inconnu.")
    if await identifiant_pris(ident):
        raise HTTPException(status_code=400, detail="Cet identifiant est déjà utilisé dans une église.")
    async with espace(code):
        doc = User(username=ident, password=hash_password(c.mot_de_passe), city=c.ville.strip(), role=c.role).model_dump()
        doc["created_at"] = datetime.now(timezone.utc).isoformat()
        await db.users.insert_one(doc)
    await _noter("creation_compte", code=code, role=c.role)
    return {"ok": True, "id": doc["id"]}


class MajCompte(BaseModel):
    bloque: Optional[bool] = None
    mot_de_passe: Optional[str] = None


@router.put("/hyper/eglises/{code}/comptes/{uid}")
async def maj_compte(code: str, uid: str, m: MajCompte, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    maj = {}
    if m.bloque is not None:
        maj["is_blocked"] = m.bloque
    if m.mot_de_passe is not None:
        if len(m.mot_de_passe) < 8:
            raise HTTPException(status_code=400, detail="Mot de passe : 8 caractères minimum.")
        maj["password"] = hash_password(m.mot_de_passe)
    if not maj:
        return {"ok": True}
    async with espace(code):
        r = await db.users.update_one({"id": uid}, {"$set": maj})
    if not r.matched_count:
        raise HTTPException(status_code=404, detail="Compte introuvable.")
    await _noter("modification_compte", code=code, champs=sorted(k if k != "password" else "mot_de_passe" for k in maj))
    return {"ok": True}


# ---------------------------------------------------------------- piloter une église

@router.post("/hyper/eglises/{code}/ouvrir")
async def ouvrir(code: str, _: dict = Depends(hyper)):
    """Session « Administrateur » de cette église, pour la piloter de l'intérieur."""
    fiche = await lire_eglise(code)
    if code != PRINCIPALE and not fiche:
        raise HTTPException(status_code=404, detail="Église introuvable.")
    await _noter("ouverture_eglise", code=code)
    return {"token": _session_gestion(code)}


# ---------------------------------------------------------------- accès Key User / STARS de chaque église

from routers import acces as _acces  # noqa: E402


async def _nom(code: str) -> str:
    return ((await lire_eglise(code)) or {}).get("nom") or ("ICC BFC-Italie" if code == PRINCIPALE else code)


@router.get("/hyper/eglises/{code}/acces")
async def acces_eglise(code: str, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    async with espace(code):
        return {"comptes": await _acces.lister(), "villes": await _acces._villes()}


@router.post("/hyper/eglises/{code}/acces")
async def creer_acces(code: str, n: _acces.NouvelAcces, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    nom = await _nom(code)
    async with espace(code):
        r = await _acces.creer(n, None, "Hyper Admin", nom)
    await _noter("creation_acces", code=code, niveau=n.niveau)
    return r


@router.put("/hyper/eglises/{code}/acces/{aid}")
async def maj_acces(code: str, aid: str, m: _acces.MajAcces, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    async with espace(code):
        return await _acces.modifier(aid, m, None)


@router.post("/hyper/eglises/{code}/acces/{aid}/mot-de-passe")
async def mdp_acces(code: str, aid: str, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    nom = await _nom(code)
    async with espace(code):
        r = await _acces.nouveau_mot_de_passe(aid, None, nom)
    await _noter("nouveau_mot_de_passe", code=code)
    return r


@router.delete("/hyper/eglises/{code}/acces/{aid}")
async def supprimer_acces(code: str, aid: str, _: dict = Depends(hyper)):
    await _verifier_eglise(code)
    async with espace(code):
        r = await _acces.supprimer(aid, None)
    await _noter("suppression_acces", code=code)
    return r


class AccesPartages(BaseModel):
    complet: bool
    ville: bool


@router.get("/hyper/acces-partages")
async def lire_acces_partages(_: dict = Depends(hyper)):
    from utils.niveaux import acces_partages
    return await acces_partages()


@router.put("/hyper/acces-partages")
async def ecrire_acces_partages(a: AccesPartages, _: dict = Depends(hyper)):
    async with registre():
        if await db.parametres.find_one({"id": "acces_partages"}, {"_id": 0, "id": 1}):
            await db.parametres.update_one({"id": "acces_partages"}, {"$set": {"complet": a.complet, "ville": a.ville}})
        else:
            await db.parametres.insert_one({"id": "acces_partages", "complet": a.complet, "ville": a.ville})
    await _noter("acces_partages", complet=a.complet, ville=a.ville)
    return {"ok": True}


@router.get("/eglise")
async def eglise_courante():
    """Nom et modules de l'église de la requête (page d'accueil, menus). Public : aucune donnée personnelle."""
    from utils.eglises import code_courant, info_publique
    return await info_publique(code_courant())


@router.get("/hyper/journal")
async def journal(_: dict = Depends(hyper)):
    async with registre():
        entrees = await db.journal.find({}, {"_id": 0}).to_list(None)
    entrees.sort(key=lambda e: e.get("le") or "", reverse=True)
    return entrees[:200]
