"""
Journal de l'application, consultable par le compte superadmin :
connexions (porte d'entrée et comptes) et modifications (ajout, changement, suppression).

Le contenu des fiches n'est jamais enregistré : seulement qui (type d'accès, ville, compte), quoi (action, module) et quand.
Les entrées de plus de 180 jours sont supprimées automatiquement.
"""
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from utils.auth import ALGORITHM, SECRET_KEY, require_account, verify_gate_token
from utils.database import db

router = APIRouter()
CONSERVATION_JOURS = 180
_IGNORES = ("/api/gate/", "/api/auth/login", "/api/auth/connexion-site", "/api/imports/", "/api/journaux", "/api/usage/")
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
    """Appelé par le middleware du serveur après chaque requête d'écriture (et après toute erreur du serveur)."""
    chemin = request.url.path
    if statut >= 500 and chemin.startswith("/api/"):
        await ecrire({"type": "erreur_serveur", "methode": request.method, "chemin": chemin,
                      "module": _module(chemin), "statut": statut, **_auteur(request)})
        return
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
    else:
        q["type"] = {"$ne": "visite"}  # les pages vues sont résumées dans « Utilisation »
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


# ==================== UTILISATION DE L'APPLICATION ====================
# Pages vues et erreurs du navigateur : chemin de la page, module, type d'accès et ville. Aucun contenu de fiche.

class Visite(BaseModel):
    chemin: str
    session: Optional[str] = None  # identifiant aléatoire de l'onglet (compte les visiteurs, sans les identifier)


class ErreurClient(BaseModel):
    chemin: str
    message: str
    session: Optional[str] = None


def _page(chemin: str) -> str:
    chemin = (chemin or "/").split("?")[0][:200]
    # identifiants et noms de ville retirés : on garde la fonction, pas la fiche
    parts = [":id" if re.search(r"\d{3,}|[0-9a-f]{8}-", p) else p for p in chemin.split("/") if p]
    return "/" + "/".join(parts[:2]) if parts else "/"


MODULES_PAGES = [
    ("Tableau de bord", ("/tableau-de-bord",)), ("Base des fidèles", ("/fideles",)),
    ("Matrice de compétence", ("/matrice-competences",)),
    ("Accueil et Intégration", ("/visitors", "/visitor", "/culte-stats", "/register", "/marquer-presences")),
    ("Promotions & Discipolat", ("/promotions", "/bergeries", "/bergerie", "/discipolat")),
    ("Familles d'Impact", ("/familles-impact", "/fi", "/trouver-ma-fi")),
    ("Évangélisation", ("/evangelisation", "/dynamique-evangelisation")),
    ("MPI", ("/mpi",)), ("Ministère des STARS", ("/ministere-stars", "/select-ville-stars", "/recensement-stars")),
    ("Administration", ("/gestion-acces", "/journaux", "/utilisation", "/import-donnees", "/admin-data", "/cities")),
    ("Accueil de l'application", ("/",)),
]


def module_page(chemin: str) -> str:
    for nom, prefixes in MODULES_PAGES:
        if any(chemin == p or (p != "/" and chemin.startswith(p)) for p in prefixes):
            return nom
    return "Autre"


@router.post("/usage/visite")
async def noter_visite(v: Visite, request: Request):
    page = _page(v.chemin)
    await ecrire({"type": "visite", "chemin": page, "module": module_page(page),
                  "session": (v.session or "")[:40], **_auteur(request)})
    return {"ok": True}


@router.post("/usage/erreur")
async def noter_erreur(e: ErreurClient, request: Request):
    page = _page(e.chemin)
    await ecrire({"type": "erreur_client", "chemin": page, "module": module_page(page),
                  "message": (e.message or "")[:300], "session": (e.session or "")[:40], **_auteur(request)})
    return {"ok": True}


def _libelle_acces(e: dict) -> str:
    a = e.get("acces")
    return {"complet": "Administrateur", "ville": "Accès ville", "compte": "Compte personnel",
            "public": "Public (formulaires)"}.get(a, a or "Inconnu")


@router.get("/utilisation")
async def utilisation(jours: int = 30, user: dict = Depends(require_account("super_admin"))):
    from collections import Counter, defaultdict
    jours = max(1, min(jours, CONSERVATION_JOURS))
    debut = datetime.now(timezone.utc) - timedelta(days=jours)
    entrees = await db.journal.find({"le": {"$gte": debut.isoformat()}}, {"_id": 0}).to_list(None)

    par_jour = defaultdict(lambda: {"visites": 0, "connexions": 0, "actions": 0, "erreurs": 0, "sessions": set()})
    modules, pages, acces, villes, heures = Counter(), Counter(), Counter(), Counter(), Counter()
    sessions, erreurs = set(), []
    totaux = Counter()
    for e in entrees:
        t, jour = e.get("type"), (e.get("le") or "")[:10]
        j = par_jour[jour]
        if t == "visite":
            j["visites"] += 1
            totaux["visites"] += 1
            modules[e.get("module") or "Autre"] += 1
            pages[e.get("chemin") or "/"] += 1
            acces[_libelle_acces(e)] += 1
            if e.get("ville"):
                villes[e["ville"]] += 1
            if e.get("session"):
                sessions.add(e["session"])
                j["sessions"].add(e["session"])
            try:
                heures[int(e["le"][11:13])] += 1
            except (KeyError, ValueError):
                pass
        elif t in ("connexion", "choix_ville"):
            if t == "connexion":
                j["connexions"] += 1
                totaux["connexions"] += 1
        elif t == "connexion_refusee":
            totaux["connexions_refusees"] += 1
        elif t in ("ajout", "modification", "suppression"):
            j["actions"] += 1
            totaux["actions"] += 1
            totaux[t] += 1
            if (e.get("statut") or 0) >= 400:
                totaux["actions_refusees"] += 1
        elif t in ("erreur_client", "erreur_serveur"):
            j["erreurs"] += 1
            totaux["erreurs"] += 1
            erreurs.append({k: e.get(k) for k in ("le", "type", "chemin", "module", "message", "statut", "methode", "acces", "ville")})

    jours_liste = []
    for i in range(jours, -1, -1):
        d = (datetime.now(timezone.utc) - timedelta(days=i)).date().isoformat()
        j = par_jour.get(d) or {"visites": 0, "connexions": 0, "actions": 0, "erreurs": 0, "sessions": set()}
        jours_liste.append({"jour": d, "visites": j["visites"], "connexions": j["connexions"], "actions": j["actions"],
                            "erreurs": j["erreurs"], "visiteurs": len(j["sessions"])})
    erreurs.sort(key=lambda x: x.get("le") or "", reverse=True)
    return {
        "jours": jours, "totaux": {**totaux, "visiteurs": len(sessions)}, "par_jour": jours_liste,
        "modules": modules.most_common(), "pages": pages.most_common(15), "acces": acces.most_common(),
        "villes": villes.most_common(), "heures": [heures.get(h, 0) for h in range(24)], "erreurs": erreurs[:100],
    }
