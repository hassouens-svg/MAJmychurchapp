"""
Plusieurs églises dans la même application (espace Hyper Admin).

- L'église d'origine (code « principal », ICC BFC-Italie) garde ses tables actuelles, sans aucun changement.
- Chaque nouvelle église a ses propres tables (préfixe « e_<code>__ ») : ses données ne croisent jamais celles des autres.
- Le registre des églises est rangé à part (préfixe « hyper__ »).

L'église d'une requête vient du jeton de connexion (champ « t »), ou, pour les pages publiques sans connexion
(formulaire nouvel arrivant, recensement, Matrice), de l'en-tête X-Eglise.
"""
import re
from contextlib import asynccontextmanager
from typing import Optional

from utils.docstore import entrer_espace, espace_courant, prefixe_eglise, sortir_espace

PRINCIPALE = "principal"
NOM_PRINCIPALE = "ICC BFC-Italie"
CODE_VALIDE = re.compile(r"^[a-z0-9]{2,12}$")

# Modules activables par église : identifiant → (libellé, préfixes des adresses API concernées)
MODULES = {
    "accueil": ("Accueil et Intégration", ("visitors", "visitor", "culte-stats", "presences", "berger-presences", "referents")),
    "promotions": ("Promotions & Discipolat", ("promotions", "bergerie", "bergeries", "bergeries-disciples", "discipolat", "comptes-rendus", "fidelisation")),
    "familles-impact": ("Familles d'Impact", ("fi", "fi-module", "familles-impact", "secteurs")),
    "mpi": ("MPI · Ministère de la prière", ("mpi",)),
    "evangelisation": ("Dynamique d'Évangélisation", ("evangelisation",)),
    "ministere-stars": ("Ministère des STARS", ("stars", "agenda", "services", "rendez-vous", "planning", "parametres", "contexte")),
    "matrice": ("Matrice de compétence", ("competences",)),
    "fideles": ("Base des fidèles", ("fideles",)),
    "emails": ("E-mails automatiques", ("mails",)),
    "evenements": ("Événements (My Events Church)", ("evenements",)),
}


def code_courant() -> str:
    """Code de l'église de la requête en cours."""
    p = espace_courant()
    return p[2:-2] if p.startswith("e_") else PRINCIPALE


def _db():
    from utils.database import db
    return db


@asynccontextmanager
async def espace(code: Optional[str]):
    """Exécute un bloc dans l'espace d'une église (None ou « principal » : l'église d'origine)."""
    jeton = entrer_espace(prefixe_eglise(None if code in (None, PRINCIPALE) else code))
    try:
        yield
    finally:
        sortir_espace(jeton)


@asynccontextmanager
async def registre():
    jeton = entrer_espace("hyper__")
    try:
        yield
    finally:
        sortir_espace(jeton)


async def lire_eglise(code: str) -> Optional[dict]:
    async with registre():
        return await _db().eglises.find_one({"id": code}, {"_id": 0})


async def toutes_les_eglises() -> list:
    async with registre():
        docs = await _db().eglises.find({}, {"_id": 0}).to_list(None)
    if not any(d["id"] == PRINCIPALE for d in docs):
        docs.append({"id": PRINCIPALE, "nom": NOM_PRINCIPALE, "actif": True, "modules_off": [], "principale": True})
    for d in docs:
        d["principale"] = d["id"] == PRINCIPALE
    return sorted(docs, key=lambda d: (not d["principale"], (d.get("nom") or "").lower()))


def module_de_chemin(chemin: str) -> Optional[str]:
    parts = [p for p in chemin.split("/") if p]
    if len(parts) < 2 or parts[0] != "api":
        return None
    tete = parts[1]
    for mid, (_, prefixes) in MODULES.items():
        if tete in prefixes:
            return mid
    return None


async def identifiant_pris(identifiant: str, sauf: Optional[str] = None) -> Optional[str]:
    """Code de l'église où cet identifiant de compte existe déjà (toutes églises confondues), sinon None."""
    cible = re.compile(f"^{re.escape(identifiant.strip())}$", re.I)
    for e in await toutes_les_eglises():
        if e["id"] == sauf:
            continue
        async with espace(e["id"]):
            if await _db().users.find_one({"username": {"$regex": cible}}, {"_id": 0, "id": 1}):
                return e["id"]
    return None


# ---------------------------------------------------------------- requêtes

def code_du_jeton(payload: Optional[dict]) -> str:
    return (payload or {}).get("t") or PRINCIPALE


async def resoudre_requete(request) -> tuple:
    """
    Église servie par la requête et éventuel refus : (code, message_de_refus ou None).
    Jeton de la porte (champ « t ») → cette église ; ancien jeton de compte → l'église d'origine ;
    sans jeton (pages publiques) → l'en-tête X-Eglise, sinon l'église d'origine.
    """
    from utils.auth import read_gate

    auth = request.headers.get("authorization", "")
    jeton = auth[7:] if auth.lower().startswith("bearer ") else ""
    payload = read_gate(jeton, "session") if jeton else None
    if payload:
        code = code_du_jeton(payload)
    elif jeton and jeton.count(".") == 2:
        code = PRINCIPALE  # comptes de l'église d'origine connectés par l'ancienne page de connexion
    else:
        demande = (request.headers.get("x-eglise") or "").strip().lower()
        code = demande if CODE_VALIDE.match(demande) else PRINCIPALE
    fiche = await lire_eglise(code)
    if code != PRINCIPALE:
        if not fiche:
            return code, "Église inconnue."
        if not fiche.get("actif", True):
            return code, "L'accès de cette église est suspendu. Contactez l'administrateur de la plateforme."
        if request.url.path.startswith("/api/imports"):
            return code, "Fonction réservée."
    module = None if request.url.path == "/api/mails/cron" else module_de_chemin(request.url.path)
    if module and module in ((fiche or {}).get("modules_off") or []):
        return code, f"Le module « {MODULES[module][0]} » n'est pas activé pour votre église."
    return code, None


async def info_publique(code: str) -> dict:
    fiche = await lire_eglise(code) or {}
    return {"code": code, "nom": fiche.get("nom") or (NOM_PRINCIPALE if code == PRINCIPALE else code),
            "principale": code == PRINCIPALE, "modules_off": fiche.get("modules_off") or [],
            "evenements": bool(fiche.get("mec_orgs"))}
