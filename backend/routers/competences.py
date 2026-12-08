"""
Matrice de compétence : l'annuaire des métiers, études et savoir-faire des membres de l'église.

Deux façons de la nourrir : le recensement des STARS (rubrique « Matrice de compétence ») et le formulaire
direct /matrice-competences/ajouter. La page publique (sans connexion) ne montre que les personnes qui ont
accepté d'y figurer, et leurs coordonnées seulement si elles ont accepté de les partager.
La gestion (liste complète, masquer, supprimer) est réservée à la direction.
"""
import re
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from utils.auth import require_account
from utils.database import db
from utils.stockage import photos_vers_stockage

router = APIRouter()

DOMAINES = [
    "Santé", "Éducation & enseignement", "Informatique & numérique", "Ingénierie & industrie", "BTP & artisanat",
    "Commerce & vente", "Finance, banque & assurance", "Droit & administration", "Communication, arts & médias",
    "Social & accompagnement", "Transport & logistique", "Hôtellerie, restauration & alimentation",
    "Agriculture & environnement", "Sécurité & défense", "Beauté & bien-être", "Sport", "Autre",
]
SITUATIONS = ["Professionnel", "Étudiant", "En formation", "En recherche d'emploi", "Retraité", "Indépendant / entrepreneur"]
_PHOTO_MAX = 3_000_000  # data URL d'une photo déjà réduite dans le navigateur
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_DIRECTION = require_account("super_admin", "pasteur", "responsable_eglise")


class CompetenceIn(BaseModel):
    prenom: str
    nom: str
    ville: str
    domaine: str
    metier: str  # profession ou études
    situation: Optional[str] = None
    description: Optional[str] = None
    photo: Optional[str] = None  # data:image/jpeg;base64,… (facultative)
    telephone: Optional[str] = None
    email: Optional[str] = None
    afficher_contact: bool = False  # accepte que ses coordonnées soient visibles sur la page
    consentement: bool = False  # accepte de figurer sur la page de la Matrice
    site_web: Optional[str] = None  # champ piège (invisible) contre les robots


def _texte(v: Optional[str], n: int) -> str:
    return re.sub(r"\s+", " ", (v or "").strip())[:n]


async def enregistrer_competence(c: CompetenceIn, source: str, star_id: Optional[str] = None) -> dict:
    """Valide et enregistre une fiche. Utilisé par le formulaire direct et par le recensement des STARS."""
    if c.site_web:
        raise HTTPException(status_code=400, detail="Envoi refusé.")
    prenom, nom, metier = _texte(c.prenom, 60), _texte(c.nom, 60), _texte(c.metier, 120)
    if not prenom or not nom or not metier or not _texte(c.ville, 80):
        raise HTTPException(status_code=400, detail="Prénom, nom, ville et métier ou études sont obligatoires.")
    if not c.consentement:
        raise HTTPException(status_code=400, detail="Cochez la case d'accord pour apparaître dans la Matrice de compétence.")
    email = _texte(c.email, 120).lower()
    if email and not _EMAIL.match(email):
        raise HTTPException(status_code=400, detail="Adresse e-mail invalide.")
    photo_url = None
    if c.photo:
        if not c.photo.startswith("data:image/") or len(c.photo) > _PHOTO_MAX:
            raise HTTPException(status_code=400, detail="Photo invalide ou trop lourde.")
        photo_url = (await photos_vers_stockage([c.photo], "competences"))[0]
    doc = {
        "id": str(uuid.uuid4()),
        "prenom": prenom, "nom": nom, "ville": _texte(c.ville, 80),
        "domaine": c.domaine if c.domaine in DOMAINES else "Autre",
        "metier": metier,
        "situation": c.situation if c.situation in SITUATIONS else None,
        "description": _texte(c.description, 600),
        "photo_url": photo_url,
        "telephone": _texte(c.telephone, 30), "email": email,
        "afficher_contact": bool(c.afficher_contact),
        "visible": True,
        "source": source, "star_id": star_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.competences.insert_one(dict(doc))
    return doc


def _publique(d: dict) -> dict:
    contact = d.get("afficher_contact")
    return {
        "id": d["id"], "prenom": d.get("prenom"), "nom": d.get("nom"), "ville": d.get("ville"),
        "domaine": d.get("domaine"), "metier": d.get("metier"), "situation": d.get("situation"),
        "description": d.get("description"), "photo_url": d.get("photo_url"),
        "telephone": d.get("telephone") if contact else None, "email": d.get("email") if contact else None,
    }


@router.get("/competences/options")
async def options():
    villes = [c.get("name") for c in await db.cities.find({}, {"_id": 0, "name": 1}).to_list(200) if c.get("name")]
    return {"domaines": DOMAINES, "situations": SITUATIONS, "villes": sorted(villes)}


@router.get("/competences/public")
async def liste_publique():
    docs = await db.competences.find({"visible": True}, {"_id": 0}).to_list(5000)
    docs.sort(key=lambda d: (d.get("prenom") or "").lower())
    return [_publique(d) for d in docs]


@router.post("/competences/public")
async def ajouter(c: CompetenceIn):
    doc = await enregistrer_competence(c, "formulaire")
    return {"message": "Merci ! Votre fiche a été ajoutée à la Matrice de compétence.", "id": doc["id"]}


@router.get("/competences")
async def liste_gestion(user: dict = Depends(_DIRECTION)):
    q = {"ville": user["city"]} if user.get("role") == "responsable_eglise" and user.get("city") else {}
    docs = await db.competences.find(q, {"_id": 0}).to_list(5000)
    docs.sort(key=lambda d: d.get("created_at") or "", reverse=True)
    return docs


class Visibilite(BaseModel):
    visible: bool


async def _fiche_geree(cid: str, user: dict) -> dict:
    d = await db.competences.find_one({"id": cid}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    if user.get("role") == "responsable_eglise" and user.get("city") and d.get("ville") != user["city"]:
        raise HTTPException(status_code=403, detail="Fiche d'une autre ville.")
    return d


@router.put("/competences/{cid}/visibilite")
async def changer_visibilite(cid: str, v: Visibilite, user: dict = Depends(_DIRECTION)):
    await _fiche_geree(cid, user)
    await db.competences.update_one({"id": cid}, {"$set": {"visible": v.visible}})
    return {"ok": True}


@router.delete("/competences/{cid}")
async def supprimer(cid: str, user: dict = Depends(_DIRECTION)):
    await _fiche_geree(cid, user)
    await db.competences.delete_one({"id": cid})
    return {"ok": True}
