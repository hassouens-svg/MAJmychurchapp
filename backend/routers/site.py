"""
Site public de l'église (vitrine) : contenu modifiable depuis l'espace Hyper Admin.

Le contenu et les images envoyées sont rangés dans le registre Hyper Admin
(tables « hyper__site_public » et « hyper__site_images ») : aucune table des églises n'est touchée.
"""
import base64
import copy
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel

from routers.hyper import _noter, hyper
from utils.database import db
from utils.eglises import registre

router = APIRouter()

_TYPES = {"image/jpeg", "image/png", "image/webp"}
_TAILLE_MAX = 3_000_000  # octets, après décodage

DEFAUT: Dict[str, Any] = {
    "nom": "Impact Centre Chrétien Dijon",
    "nom_court": "ICC Dijon",
    "hero": {
        "image": "/site/hero.webp",
        "titre": "Impact Centre Chrétien Dijon",
        "sous_titre": "Construisons des générations de disciples qui influencent positivement leur environnement.",
        "bouton": "Nous rejoindre dimanche",
    },
    "bienvenue": {
        "titre": "Une église, une famille",
        "texte": (
            "Que vous veniez pour la première fois ou que vous cherchiez une famille spirituelle, "
            "vous êtes le bienvenu. Chaque semaine, nous nous retrouvons pour louer Dieu, "
            "écouter sa Parole et grandir ensemble."
        ),
        "image": "/site/assemblee.webp",
    },
    "programme_titre": "Notre programme de la semaine",
    "programme": [
        {"id": "mardi", "jour": "Mardi", "titre": "Culte de prières et de témoignages", "horaire": "",
         "lieu": "ICC Dijon", "description": "Un temps de prière et de partage des témoignages de ce que Dieu fait.",
         "affiche": "/site/mardi.webp"},
        {"id": "mercredi", "jour": "Mercredi", "titre": "Rendez-vous des disciples", "horaire": "20h30 – 21h30",
         "lieu": "En ligne sur Google Meet", "description": "Le rendez-vous hebdomadaire pour grandir comme disciple.",
         "affiche": "/site/mercredi.webp"},
        {"id": "jeudi", "jour": "Jeudi", "titre": "Familles d'Impact", "horaire": "À partir de 19h30",
         "lieu": "Chez nos familles d'accueil", "description": "Des petits groupes de quartier pour prier, partager et s'entraider.",
         "affiche": "/site/jeudi.webp"},
        {"id": "vendredi", "jour": "Vendredi", "titre": "Atmosphère de prières prophétiques", "horaire": "20h00",
         "lieu": "ICC Dijon", "description": "Une soirée de prière et d'intercession.",
         "affiche": "/site/vendredi.webp"},
        {"id": "dimanche", "jour": "Dimanche", "titre": "Cultes du dimanche",
         "horaire": "08h45 et 11h00 (FR/EN) · 14h00 Culte des Jeunes Prodiges",
         "lieu": "ICC Dijon", "description": "Navette et covoiturage possibles : contactez-nous.",
         "affiche": "/site/dimanche.webp"},
    ],
    "galerie": ["/site/louange.webp", "/site/predication.webp", "/site/assemblee.webp", "/site/hero.webp"],
    "evenements": {
        "titre": "Nos événements",
        "texte": "Conférences, concerts, séminaires : retrouvez tous nos événements et inscrivez-vous en ligne.",
        "lien": "https://my-events-church.org",
    },
    "don": {
        "titre": "Soutenir l'œuvre",
        "texte": "Vos dons permettent de faire avancer l'œuvre de Dieu et de bénir notre ville.",
        "lien": "https://dons2.egliseicc.com",
    },
    "contact": {
        "adresse": "9 rue du Champ aux Prêtres, 21000 Dijon",
        "telephones": ["+33 6 50 60 71 33", "+33 7 67 29 95 23"],
        "email": "",
        "lat": 47.3300,
        "lng": 5.0480,
    },
    "reseaux": {
        "instagram": "https://www.instagram.com/egliseiccdijon",
        "facebook": "https://www.facebook.com/egliseiccdijon",
        "youtube": "",
        "tiktok": "",
    },
    "expansions_titre": "Nos expansions",
    "expansions_texte": "Une famille, plusieurs adresses : retrouvez l'église la plus proche de chez vous.",
    "expansions": [
        {"id": "besancon", "nom": "Impact Centre Chrétien Besançon", "ville": "Besançon", "adresse": "Besançon",
         "telephone": "", "responsable": "", "horaires": "Culte le dimanche", "description": "",
         "affiche": "/site/predication.webp", "lat": 47.2378, "lng": 6.0241, "actif": True},
    ],
}

_CHAMPS = set(DEFAUT)


def _fusion(defaut, valeur):
    """Contenu enregistré par-dessus le contenu par défaut (les listes enregistrées remplacent)."""
    if isinstance(defaut, dict) and isinstance(valeur, dict):
        r = dict(defaut)
        for k, v in valeur.items():
            r[k] = _fusion(defaut.get(k), v) if k in defaut else v
        return r
    return copy.deepcopy(defaut) if valeur is None else valeur


async def _contenu() -> dict:
    async with registre():
        doc = await db.site_public.find_one({"id": "site"}, {"_id": 0})
    enregistre = (doc or {}).get("contenu") or {}
    return _fusion(copy.deepcopy(DEFAUT), {k: v for k, v in enregistre.items() if k in _CHAMPS})


@router.get("/site")
async def site_public(response: Response):
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=60, stale-while-revalidate=600"
    contenu = await _contenu()
    contenu["expansions"] = [e for e in contenu.get("expansions") or [] if e.get("actif", True)]
    return contenu


@router.get("/site/images/{iid}")
async def image(iid: str):
    if not re.fullmatch(r"[a-f0-9]{32}", iid):
        raise HTTPException(status_code=404, detail="Image introuvable.")
    async with registre():
        doc = await db.site_images.find_one({"id": iid}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Image introuvable.")
    return Response(
        content=base64.b64decode(doc["donnees"]), media_type=doc["type"],
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


# --- Hyper Admin -------------------------------------------------------------------------------

class Contenu(BaseModel):
    contenu: Dict[str, Any]


class NouvelleImage(BaseModel):
    type: str
    donnees: str  # base64, sans préfixe « data: »
    nom: str = ""


@router.get("/hyper/site")
async def lire(_: dict = Depends(hyper)):
    return {"contenu": await _contenu(), "defaut": DEFAUT}


@router.put("/hyper/site")
async def enregistrer(c: Contenu, _: dict = Depends(hyper)):
    contenu = {k: v for k, v in c.contenu.items() if k in _CHAMPS}
    for e in contenu.get("expansions") or []:
        if isinstance(e, dict) and not e.get("id"):
            e["id"] = uuid.uuid4().hex[:12]
    async with registre():
        await db.site_public.update_one(
            {"id": "site"},
            {"$set": {"id": "site", "contenu": contenu, "maj": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
    await _noter("site_modifie")
    return {"ok": True, "contenu": await _contenu()}


@router.post("/hyper/site/reinitialiser")
async def reinitialiser(_: dict = Depends(hyper)):
    async with registre():
        await db.site_public.delete_one({"id": "site"})
    await _noter("site_reinitialise")
    return {"ok": True, "contenu": await _contenu()}


@router.post("/hyper/site/images")
async def envoyer_image(i: NouvelleImage, _: dict = Depends(hyper)):
    if i.type not in _TYPES:
        raise HTTPException(status_code=400, detail="Format accepté : JPEG, PNG ou WebP.")
    try:
        brut = base64.b64decode(i.donnees, validate=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Image illisible.")
    if len(brut) > _TAILLE_MAX:
        raise HTTPException(status_code=400, detail="Image trop lourde (3 Mo maximum).")
    iid = uuid.uuid4().hex
    async with registre():
        await db.site_images.insert_one({
            "id": iid, "type": i.type, "donnees": i.donnees, "nom": i.nom[:120], "taille": len(brut),
            "cree_le": datetime.now(timezone.utc).isoformat(),
        })
    return {"url": f"/api/site/images/{iid}"}
