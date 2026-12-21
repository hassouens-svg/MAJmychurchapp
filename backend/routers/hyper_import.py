"""
Import sûr d'un fichier JSON de données (Hyper Admin uniquement).

Règle : on n'efface rien et on n'écrase rien.
- une fiche absente de la base est ajoutée ;
- une fiche déjà présente (même identifiant) est seulement complétée : un champ vide ou absent en base
  prend la valeur du fichier ; un champ déjà rempli garde sa valeur (la différence est comptée, pas appliquée).

Le navigateur lit le fichier et l'envoie par paquets (une collection à la fois), d'abord pour une analyse
sans écriture, puis pour l'application. Avant d'appliquer, il télécharge une sauvegarde des collections touchées.
"""
import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from routers.hyper import _noter, hyper
from utils.database import db
from utils.eglises import espace, toutes_les_eglises

router = APIRouter()

_NOM = re.compile(r"^[a-z][a-z0-9_]{1,60}$")
_INTERDITES = {"journal", "usage", "mail_parametres", "mail_envois", "imports_fichiers"}  # suivi interne de l'application
# Fiches sans identifiant commun mais qu'on reconnaît autrement (pour ne pas créer de doublons)
_CLES_SECONDAIRES = {"users": ("username",), "cities": ("name",)}
_MAX_PAQUET = 1000


class Paquet(BaseModel):
    eglise: str = "principal"
    collection: str
    documents: List[Dict[str, Any]]


def _vide(v) -> bool:
    return v is None or v == "" or v == [] or v == {}


def _propre(d: dict) -> dict:
    return {k: v for k, v in d.items() if k != "_id" and isinstance(k, str) and not k.startswith("$")}


def _signature(d: dict) -> str:
    return json.dumps(d, sort_keys=True, default=str, ensure_ascii=False)


async def _verifier(p: Paquet):
    if not _NOM.match(p.collection) or p.collection.startswith(("hyper", "e_")) or p.collection in _INTERDITES:
        raise HTTPException(status_code=400, detail=f"Collection « {p.collection} » non importable.")
    if len(p.documents) > _MAX_PAQUET:
        raise HTTPException(status_code=400, detail="Paquet trop gros.")
    if p.eglise not in {e["id"] for e in await toutes_les_eglises()}:
        raise HTTPException(status_code=404, detail="Église introuvable.")


async def _plan(p: Paquet) -> dict:
    """Compare le paquet à la base (sans rien écrire) et prépare les opérations."""
    existants = await db[p.collection].find({}, {"_id": 0}).to_list(None)
    par_id = {d["id"]: d for d in existants if d.get("id") is not None}
    secondaires = {}
    for cle in _CLES_SECONDAIRES.get(p.collection, ()):
        secondaires[cle] = {str(d[cle]).strip().lower(): d for d in existants if not _vide(d.get(cle))}
    signatures = {_signature(d) for d in existants}

    ajouts, completions = [], []
    identiques = differences = ignores = 0
    deja_vus = set()
    for brut in p.documents:
        if not isinstance(brut, dict):
            ignores += 1
            continue
        doc = _propre(brut)
        if not doc:
            ignores += 1
            continue
        cible = par_id.get(doc.get("id")) if doc.get("id") is not None else None
        if cible is None:
            for cle, index in secondaires.items():
                if not _vide(doc.get(cle)) and str(doc[cle]).strip().lower() in index:
                    cible = index[str(doc[cle]).strip().lower()]
                    break
        if cible is None:
            if doc.get("id") is None and _signature(doc) in signatures:
                identiques += 1
                continue
            cle_doublon = doc.get("id") if doc.get("id") is not None else _signature(doc)
            if cle_doublon in deja_vus:  # même fiche deux fois dans le fichier
                continue
            deja_vus.add(cle_doublon)
            ajouts.append(doc if doc.get("id") is not None else {**doc, "id": str(uuid.uuid4())})
            continue
        manquants = {k: v for k, v in doc.items() if k != "id" and not _vide(v) and _vide(cible.get(k))}
        differences += sum(1 for k, v in doc.items() if k != "id" and not _vide(v) and not _vide(cible.get(k))
                           and _signature({"v": v}) != _signature({"v": cible.get(k)}))
        if manquants and cible.get("id") is not None:
            completions.append((cible, manquants))
        else:
            identiques += 1
    return {"ajouts": ajouts, "completions": completions, "identiques": identiques,
            "differences": differences, "ignores": ignores}


def _bilan(plan: dict) -> dict:
    return {"nouveaux": len(plan["ajouts"]), "a_completer": len(plan["completions"]),
            "champs_completes": sum(len(m) for _, m in plan["completions"]),
            "identiques": plan["identiques"], "differences_gardees": plan["differences"], "ignores": plan["ignores"]}


@router.post("/hyper/import/analyser")
async def analyser(p: Paquet, _: dict = Depends(hyper)):
    await _verifier(p)
    async with espace(p.eglise):
        return _bilan(await _plan(p))


@router.post("/hyper/import/appliquer")
async def appliquer(p: Paquet, _: dict = Depends(hyper)):
    await _verifier(p)
    async with espace(p.eglise):
        plan = await _plan(p)
        coll = db[p.collection]
        for doc in plan["ajouts"]:
            await coll.insert_one(dict(doc))
        for cible, manquants in plan["completions"]:
            await coll.update_one({"id": cible["id"]}, {"$set": manquants})
    bilan = _bilan(plan)
    if bilan["nouveaux"] or bilan["a_completer"]:
        await _noter("import_donnees", eglise=p.eglise, collection=p.collection,
                     ajoutes=bilan["nouveaux"], completes=bilan["a_completer"])
    return bilan


class Sauvegarde(BaseModel):
    eglise: str = "principal"
    collections: List[str]


@router.post("/hyper/import/sauvegarde")
async def sauvegarde(s: Sauvegarde, _: dict = Depends(hyper)):
    if s.eglise not in {e["id"] for e in await toutes_les_eglises()}:
        raise HTTPException(status_code=404, detail="Église introuvable.")
    noms = [c for c in s.collections if _NOM.match(c) and not c.startswith(("hyper", "e_"))][:100]
    async with espace(s.eglise):
        donnees = {c: await db[c].find({}, {"_id": 0}).to_list(None) for c in noms}
    return {"eglise": s.eglise, "le": datetime.now(timezone.utc).isoformat(), "donnees": donnees}
