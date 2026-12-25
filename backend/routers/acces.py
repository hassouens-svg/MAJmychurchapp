"""
Gestion des accès Key User (niveau 2) et STARS (niveau 3).

- Hyper Admin (espace Technique ou Gestion) : crée et gère les accès de toutes les villes.
- Key User : crée et gère les Key Users et STARS de SA ville uniquement.
- STARS : ne gère aucun accès ; voit seulement son profil (GET /acces/moi).

Seuls les comptes portant le champ « niveau » sont listés ou modifiés ici : les anciens comptes ne sont jamais touchés.
À la création, l'identifiant et le mot de passe sont envoyés par e-mail à la personne (quand l'envoi est configuré) ;
sinon ils sont affichés une seule fois à celui qui crée l'accès.
"""
import re
import secrets
import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from utils.auth import get_current_user, hash_password
from utils.database import db
from utils.niveaux import (
    KEY_USER, MODULES_STARS, NIVEAUX, ROLE_INTERNE, STARS, TOUT, email_valide, exiger, modules_propres,
)

router = APIRouter()
_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"


def mot_de_passe_aleatoire() -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(10))


def _public(u: dict) -> dict:
    return {"id": u.get("id"), "email": u.get("username"), "nom": u.get("nom") or "", "niveau": u.get("niveau"),
            "ville": u.get("city") or "", "modules": u.get("modules") or [], "bloque": bool(u.get("is_blocked")),
            "cree_par": u.get("cree_par") or "", "created_at": u.get("created_at")}


def _qui(user: dict) -> str:
    if user.get("acces") == "compte":
        return user.get("username") or "compte"
    return "Hyper Admin" if user.get("h") else "Administrateur"


def gestionnaire(user: dict) -> dict:
    """Qui gère les accès, et pour quelle ville : {'toutes': bool, 'ville': str}. Refus pour les autres."""
    if user.get("niveau") == KEY_USER:
        return {"toutes": False, "ville": user.get("city") or ""}
    if user.get("niveau") == STARS or user.get("acces") == "ville":
        exiger(False, "La gestion des accès est réservée aux Key Users.")
    exiger(user.get("acces") == "complet" or user.get("role") in ("super_admin", "pasteur"),
           "La gestion des accès est réservée aux Key Users.")
    return {"toutes": True, "ville": ""}


async def utilisateur(credentials=Depends(get_current_user)) -> dict:
    return credentials


# ---------------------------------------------------------------- opérations (dans l'espace de l'église courante)

class NouvelAcces(BaseModel):
    niveau: str
    email: str
    nom: str = ""
    ville: str = ""
    modules: List[str] = []
    mot_de_passe: Optional[str] = None


class MajAcces(BaseModel):
    nom: Optional[str] = None
    modules: Optional[List[str]] = None
    bloque: Optional[bool] = None
    ville: Optional[str] = None


async def lister(ville: Optional[str] = None) -> list:
    q = {"niveau": {"$in": list(NIVEAUX)}}
    if ville:
        q["city"] = ville
    docs = await db.users.find(q, {"_id": 0, "password": 0}).to_list(None)
    docs.sort(key=lambda u: (u.get("city") or "", u.get("niveau") != KEY_USER, (u.get("nom") or u.get("username") or "").lower()))
    return [_public(u) for u in docs]


async def _villes() -> list:
    return [c.get("name") for c in await db.cities.find({}, {"_id": 0, "name": 1}).to_list(None) if c.get("name")]


async def creer(n: NouvelAcces, ville_imposee: Optional[str], cree_par: str, nom_eglise: str) -> dict:
    from utils.eglises import identifiant_pris
    exiger(n.niveau in NIVEAUX, "Niveau inconnu.", 400)
    email = n.email.strip().lower()
    exiger(email_valide(email), "L'identifiant doit être une adresse e-mail valide.", 400)
    ville = (ville_imposee if ville_imposee is not None else n.ville).strip()
    exiger(bool(ville), "Choisissez la ville de cet accès.", 400)
    villes = await _villes()
    exiger(not villes or ville in villes, "Ville inconnue.", 400)
    modules = modules_propres(n.modules) if n.niveau == STARS else []
    exiger(n.niveau != STARS or bool(modules), "Choisissez au moins un module pour cet accès STARS.", 400)
    mdp = (n.mot_de_passe or "").strip() or mot_de_passe_aleatoire()
    exiger(len(mdp) >= 8, "Mot de passe : 8 caractères minimum.", 400)
    if await db.users.find_one({"username": {"$regex": f"^{re.escape(email)}$", "$options": "i"}}, {"_id": 0, "id": 1}) \
            or await identifiant_pris(email):
        raise HTTPException(status_code=400, detail="Cette adresse e-mail a déjà un accès.")
    doc = {"id": str(uuid.uuid4()), "username": email, "password": hash_password(mdp), "nom": re.sub(r"\s+", " ", n.nom.strip())[:80],
           "city": ville, "role": ROLE_INTERNE, "niveau": n.niveau, "modules": modules, "is_blocked": False,
           "cree_par": cree_par[:80], "created_at": datetime.now(timezone.utc).isoformat()}
    await db.users.insert_one(dict(doc))
    envoye = await envoyer_acces(doc, mdp, nom_eglise)
    from routers.journal import ecrire
    await ecrire({"type": "creation_acces", "niveau": n.niveau, "ville": ville, "par": cree_par[:80]})
    return {"ok": True, "acces": _public(doc), "mail_envoye": envoye, "mot_de_passe": None if envoye else mdp}


async def modifier(aid: str, m: MajAcces, ville_imposee: Optional[str]) -> dict:
    u = await db.users.find_one({"id": aid, "niveau": {"$in": list(NIVEAUX)}}, {"_id": 0})
    exiger(bool(u), "Accès introuvable.", 404)
    exiger(ville_imposee is None or u.get("city") == ville_imposee, "Cet accès appartient à une autre ville.")
    maj = {}
    if m.nom is not None:
        maj["nom"] = re.sub(r"\s+", " ", m.nom.strip())[:80]
    if m.modules is not None and u.get("niveau") == STARS:
        mods = modules_propres(m.modules)
        exiger(bool(mods), "Choisissez au moins un module.", 400)
        maj["modules"] = mods
    if m.bloque is not None:
        maj["is_blocked"] = bool(m.bloque)
    if m.ville is not None and ville_imposee is None and m.ville.strip():
        maj["city"] = m.ville.strip()
    if maj:
        await db.users.update_one({"id": aid}, {"$set": maj})
    return {"ok": True}


async def nouveau_mot_de_passe(aid: str, ville_imposee: Optional[str], nom_eglise: str) -> dict:
    u = await db.users.find_one({"id": aid, "niveau": {"$in": list(NIVEAUX)}}, {"_id": 0})
    exiger(bool(u), "Accès introuvable.", 404)
    exiger(ville_imposee is None or u.get("city") == ville_imposee, "Cet accès appartient à une autre ville.")
    mdp = mot_de_passe_aleatoire()
    await db.users.update_one({"id": aid}, {"$set": {"password": hash_password(mdp)}})
    envoye = await envoyer_acces(u, mdp, nom_eglise, nouveau=True)
    return {"ok": True, "mail_envoye": envoye, "mot_de_passe": None if envoye else mdp}


async def supprimer(aid: str, ville_imposee: Optional[str], moi: Optional[str] = None) -> dict:
    u = await db.users.find_one({"id": aid, "niveau": {"$in": list(NIVEAUX)}}, {"_id": 0})
    exiger(bool(u), "Accès introuvable.", 404)
    exiger(ville_imposee is None or u.get("city") == ville_imposee, "Cet accès appartient à une autre ville.")
    exiger(aid != moi, "Vous ne pouvez pas supprimer votre propre accès.", 400)
    await db.users.delete_one({"id": aid, "niveau": {"$in": list(NIVEAUX)}})
    return {"ok": True}


# ---------------------------------------------------------------- e-mail d'accès

LIBELLES = {KEY_USER: "Key User", STARS: "STARS"}


async def envoyer_acces(doc: dict, mdp: str, nom_eglise: str, nouveau: bool = False) -> bool:
    """Envoie l'identifiant et le mot de passe à la personne. False si l'envoi n'est pas configuré ou a échoué."""
    from routers.mails import APP_URL, _envoyer, _gabarit, envoi_configure
    from utils.eglises import MODULES
    if not envoi_configure():
        return False
    import html
    niveau = LIBELLES.get(doc.get("niveau"), "")
    mods = doc.get("modules") or []
    portee = ("tous les modules" if TOUT in mods else ", ".join(MODULES[m][0] for m in mods if m in MODULES)) if doc.get("niveau") == STARS \
        else "tous les modules, la gestion des accès et le tableau de bord"
    corps = (f"<p>Votre accès <b>{niveau}</b> pour <b>{html.escape(doc.get('city') or '')}</b> est prêt.</p>"
             f"<p>Il vous ouvre : {html.escape(portee)}.</p>"
             f"<table style='margin:12px 0;border-collapse:collapse'>"
             f"<tr><td style='padding:4px 12px 4px 0;color:#64748b'>Identifiant</td><td><b>{html.escape(doc['username'])}</b></td></tr>"
             f"<tr><td style='padding:4px 12px 4px 0;color:#64748b'>Mot de passe</td><td><b style='font-family:monospace'>{html.escape(mdp)}</b></td></tr></table>"
             "<p>Gardez ce message pour vous. Si vous ne l'attendiez pas, ignorez-le.</p>")
    titre = "Votre nouveau mot de passe" if nouveau else "Votre accès MyChurchApp"
    try:
        await _envoyer(doc["username"], f"{titre} · {nom_eglise}", _gabarit(titre, f"Bonjour {html.escape(doc.get('nom') or '')},", corps,
                                                                          APP_URL, "Se connecter"))
        return True
    except Exception:
        return False


async def _nom_eglise() -> str:
    from utils.eglises import code_courant, info_publique
    return (await info_publique(code_courant())).get("nom") or "MyChurchApp"


# ---------------------------------------------------------------- routes (église courante)

@router.get("/acces/moi")
async def moi(user: dict = Depends(utilisateur)):
    """Niveau, ville et modules de la personne connectée (accueil, menus, liste « ce que vous pouvez faire »)."""
    from utils.eglises import MODULES
    if user.get("acces") == "compte":
        niveau = user.get("niveau") or "admin"
    elif user.get("acces") == "ville":
        niveau = "ville_commun"
    else:
        niveau = "hyper" if user.get("h") else "admin_commun"
    return {"niveau": niveau, "ville": user.get("city") if niveau in (KEY_USER, STARS, "ville_commun") else "",
            "modules": user.get("modules") or [], "nom": user.get("nom") or user.get("username") or "",
            "modules_stars": [{"id": m, "nom": MODULES[m][0]} for m in MODULES_STARS],
            "peut_gerer": niveau in (KEY_USER, "admin", "hyper", "admin_commun")}


@router.get("/acces/comptes")
async def comptes(ville: Optional[str] = None, user: dict = Depends(utilisateur)):
    g = gestionnaire(user)
    return {"comptes": await lister(g["ville"] or ville), "ville_imposee": g["ville"] or None,
            "villes": [g["ville"]] if g["ville"] else await _villes()}


@router.post("/acces/comptes")
async def creer_route(n: NouvelAcces, user: dict = Depends(utilisateur)):
    g = gestionnaire(user)
    return await creer(n, g["ville"] or None, _qui(user), await _nom_eglise())


@router.put("/acces/comptes/{aid}")
async def modifier_route(aid: str, m: MajAcces, user: dict = Depends(utilisateur)):
    g = gestionnaire(user)
    exiger(not (m.bloque and aid == user.get("id")), "Vous ne pouvez pas bloquer votre propre accès.", 400)
    return await modifier(aid, m, g["ville"] or None)


@router.post("/acces/comptes/{aid}/mot-de-passe")
async def mdp_route(aid: str, user: dict = Depends(utilisateur)):
    g = gestionnaire(user)
    return await nouveau_mot_de_passe(aid, g["ville"] or None, await _nom_eglise())


@router.delete("/acces/comptes/{aid}")
async def supprimer_route(aid: str, user: dict = Depends(utilisateur)):
    g = gestionnaire(user)
    return await supprimer(aid, g["ville"] or None, user.get("id"))
