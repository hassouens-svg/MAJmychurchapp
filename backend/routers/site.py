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
        "images": ["/site/hero.webp", "/site/predication.webp", "/site/assemblee.webp"],
        "intervalle": 5,
        "titre": "Impact Centre Chrétien Dijon",
        "sous_titre": "Construisons des générations de disciples qui influencent positivement leur environnement.",
        "bouton": "Nous rejoindre dimanche",
    },
    "direct": {
        "actif": True,
        "libelle": "ICC Dijon TV",
        "lien": "https://www.youtube.com/results?search_query=ICC+Dijon+TV",
        "duree_minutes": 120,
        "creneaux": [{"jour": "dimanche", "heure": "09:00"}, {"jour": "mardi", "heure": "19:30"}],
    },
    "leaders": [
        {"id": "castanou-yvan", "groupe": "Nos pères spirituels", "fond": "sombre",
         "role": "Père fondateur des églises Impact Centre Chrétien",
         "noms": "Pasteurs Yvan & Modestine CASTANOU", "image": "/site/castanou-yvan.webp",
         "description": (
             "Yvan Castanou est le Père fondateur des églises « Impact Centre Chrétien » implantées dans le monde, "
             "à travers lesquelles le Saint-Esprit transforme une multitude d'hommes et de femmes en de véritables "
             "adorateurs (disciples). Après un premier cursus biblique en Angleterre, il a suivi l'Institut Biblique "
             "de Paris et l'Académie des Hautes Études Théologiques et Pastorales.")},
        {"id": "castanou-yves", "groupe": "Nos pères spirituels", "fond": "clair",
         "role": "",
         "noms": "Pasteurs Yves & Habi CASTANOU", "image": "/site/castanou-yves.webp",
         "description": (
             "Les pasteurs Yves et Habi Castanou accompagnent la famille Impact Centre Chrétien avec un cœur de "
             "père et de mère, pour que chacun grandisse dans la foi et accomplisse l'appel de Dieu sur sa vie.")},
        {"id": "hamy", "groupe": "Nos bergers en BFC", "fond": "clair",
         "role": "Bergers d'Impact Centre Chrétien en Bourgogne-Franche-Comté",
         "noms": "Pasteurs Narcisse & Nathalie HAMY", "image": "/site/bergers.webp",
         "description": (
             "Les pasteurs Narcisse et Nathalie Hamy prennent soin des églises Impact Centre Chrétien de "
             "Bourgogne-Franche-Comté. Leur désir : que chacun trouve une famille, grandisse dans la foi "
             "et serve Dieu avec ses dons.")},
    ],
    "vision": {
        "sur": "Qui sommes-nous ?",
        "titre": "Notre Vision",
        "texte": (
            "Construire des hommes et des femmes qui inspirent et influencent positivement leur environnement "
            "pour la gloire de Dieu et pour l'avancement de l'humanité."),
        "image": "/site/vision.webp",
        "intro": "Impact Centre Chrétien, c'est un centre de",
        "points": [{"titre": t, "texte": ""} for t in (
            "Refuge", "Transformation", "Puissance spirituelle", "Formation", "Adoration", "Excellence",
            "Édification et épanouissement", "Puissance économique et financière", "Communion et d'expression",
            "En devenir", "Multiracial", "Impact")],
    },
    "pages": {
        "fdd": {
            "titre": "Familles de disciples", "sur": "Personne ne reste seul",
            "accroche": "Une écoute, une aide, une famille. Ici, personne ne traverse les difficultés seul.",
            "texte": (
                "Une famille de disciples, c'est un petit groupe de frères et sœurs qui marchent ensemble. "
                "On s'écoute, on prie les uns pour les autres, on s'entraide et on grandit dans la foi. "
                "Quelle que soit votre situation, quelqu'un est là pour vous."),
            "image": "/site/fdd-1.webp", "noir_blanc": True,
            "galerie": [],
            "chiffre": "5", "chiffre_libelle": "familles de disciples à ICC Dijon",
            "points": [
                {"titre": "On vous écoute", "texte": "Vous voulez parler à quelqu'un ? Une personne de confiance prend le temps de vous écouter."},
                {"titre": "On vous aide", "texte": "Solitude, difficultés, questions : on cherche des solutions avec vous."},
                {"titre": "On prie avec vous", "texte": "Vos sujets de prière sont portés par toute une famille."},
                {"titre": "On grandit ensemble", "texte": "Découvrir la Bible et avancer pas à pas, à votre rythme."},
            ],
            "diapos": [
                {"titre": "Trouver des réponses.", "texte": "Un lieu pour parler, être soutenu et prier, si vous le souhaitez.",
                 "bouton": "Voir les rendez-vous", "cible": "#chaque-semaine", "image": "/site/fdd-1.webp"},
                {"titre": "Quelqu'un est là pour vous écouter.", "texte": "Sans jugement, à votre rythme.",
                 "bouton": "Recevoir un mot d'encouragement", "cible": "#lettre", "image": "/site/fdd-2.webp"},
                {"titre": "Le premier pas, c'est de ne plus rester seul.", "texte": "Une famille vous attend, tout près de chez vous.",
                 "bouton": "Rejoindre une famille", "cible": "#rejoindre", "image": "/site/fdd-3.webp"},
                {"titre": "Venez comme vous êtes.", "texte": "La porte est ouverte, sans inscription.",
                 "bouton": "Voir les rendez-vous", "cible": "#chaque-semaine", "image": "/site/fdd-4.webp"},
            ],
            "badges": ["Entrée libre", "Écoute bienveillante", "À votre rythme"],
            "semaine_titre": "Chaque semaine",
            "semaine_texte": "Pas besoin de s'inscrire pour venir : la porte est ouverte. Touchez un rendez-vous pour voir le détail, l'ajouter à votre agenda ou trouver le chemin.",
            "sante": {
                "titre": "Votre santé d'abord",
                "texte": "L'écoute et la prière ne remplacent pas un suivi médical ou psychologique. Si vous êtes en danger, appelez tout de suite.",
                "numeros": [{"numero": "15", "libelle": "SAMU"}, {"numero": "112", "libelle": "Urgences"},
                            {"numero": "3114", "libelle": "Prévention du suicide"}],
                "note": "Le 3114 répond gratuitement, 24 h/24 et 7 j/7.",
            },
            "accueil_titre": "Notre façon de vous accueillir.",
            "accueil": [
                {"titre": "Sans jugement", "texte": "Vous êtes reçu avec respect, quelle que soit votre histoire."},
                {"titre": "Vous restez libre", "texte": "La prière et le partage de la foi sont proposés, jamais imposés."},
                {"titre": "Vous décidez", "texte": "Vous choisissez ce que vous recevez, et vous pouvez tout arrêter en un clic."},
            ],
            "lettre": {
                "titre": "Un mot qui fortifie, chaque semaine.",
                "texte": "Une courte parole d'encouragement et le programme de la semaine, directement dans votre boîte mail.",
                "avantages": ["Un seul message par semaine, le lundi matin", "Désinscription en un clic", "Téléphone toujours facultatif"],
                "formulaire": "Chaque semaine : un message d'encouragement et les rendez-vous de l'église.",
                "mention": "Vos informations servent uniquement à ces envois. Vous pouvez vous désinscrire à tout moment, en un clic, depuis chaque message.",
                "actif": False, "jour": 0, "sujet": "Un mot pour votre semaine",
                "encouragements": [
                    {"titre": "Vous n'êtes pas seul", "texte": "« Ne crains rien, car je suis avec toi ; ne promène pas des regards inquiets, car je suis ton Dieu. » (Ésaïe 41.10)\nCette semaine, quoi que vous traversiez, Dieu marche avec vous. Et une famille est là pour vous."},
                    {"titre": "Un pas après l'autre", "texte": "« Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos. » (Matthieu 11.28)\nPas besoin d'avoir toutes les réponses pour avancer. Déposez votre fardeau, un pas après l'autre."},
                    {"titre": "Une espérance solide", "texte": "« Car je connais les projets que j'ai formés sur vous, projets de paix et non de malheur, afin de vous donner un avenir et de l'espérance. » (Jérémie 29.11)\nVotre histoire n'est pas finie. Dieu a encore de bonnes choses en réserve."},
                    {"titre": "La force de chaque jour", "texte": "« Je puis tout par celui qui me fortifie. » (Philippiens 4.13)\nCette semaine, ne comptez pas seulement sur vos forces : Dieu donne la force nécessaire pour chaque jour."},
                ],
            },
            "porte_titre": "La porte est ouverte.",
            "porte_texte": "Venez comme vous êtes, avec qui vous voulez, sans inscription.",
            "acces": "",
            "email": "",
            "cta_titre": "Voulez-vous rejoindre une famille de disciples ?",
            "cta_texte": "Appelez-nous ou envoyez un message : nous vous mettons en relation avec une famille près de chez vous.",
            "telephone": "+33 6 50 60 71 33",
        },
        "fi": {
            "titre": "Familles d'Impact", "sur": "Chaque jeudi, près de chez vous",
            "accroche": "Des maisons ouvertes dans toute la ville pour partager, prier et s'entraider.",
            "texte": (
                "Une Famille d'Impact (FI), c'est une rencontre chaque semaine chez une famille d'accueil, "
                "dans votre quartier. On y vit des moments de partage, de communion fraternelle, d'édification "
                "et de soutien. Chacun y a sa place, que vous soyez à l'église depuis longtemps ou non."),
            "image": "/site/louange.webp", "noir_blanc": False, "details_complets": True,
            "chiffre": "", "chiffre_libelle": "",
            "points": [
                {"titre": "Près de chez vous", "texte": "Des FI dans plusieurs quartiers : trouvez la plus proche sur la carte."},
                {"titre": "Chaque jeudi", "texte": "Rendez-vous à partir de 19h30, chez nos familles d'accueil."},
                {"titre": "Une vraie famille", "texte": "Partage de la Parole, prière, témoignages et amitié."},
            ],
            "cta_titre": "Envie de rejoindre une Famille d'Impact ?",
            "cta_texte": "Contactez-nous, nous vous orientons vers la FI la plus proche de chez vous.",
            "telephone": "+33 6 50 60 71 33",
        },
        "stars": {
            "titre": "STARS", "sur": "Servir Dieu avec ses talents",
            "accroche": "Une STAR, c'est un serviteur qui travaille activement pour le Royaume de Dieu.",
            "texte": (
                "À ICC Dijon, les STARS sont les bénévoles qui font vivre l'église : chacun met ses dons et son "
                "temps au service de Dieu et des autres. Accueil, louange, médias, enfants… il y a une place pour vous."),
            "image": "/site/predication.webp", "noir_blanc": False,
            "galerie": ["/site/louange.webp", "/site/hero.webp", "/site/predication.webp", "/site/assemblee.webp"],
            "chiffre": "", "chiffre_libelle": "",
            "points": [
                {"titre": "Accueil", "texte": "Recevoir chaque personne avec le sourire dès son arrivée."},
                {"titre": "Louange", "texte": "Chanter et jouer pour conduire l'église dans l'adoration."},
                {"titre": "Médias", "texte": "Son, image, réseaux sociaux et directs."},
                {"titre": "Enfants", "texte": "Enseigner et prendre soin des plus jeunes."},
                {"titre": "Intercession", "texte": "Porter l'église et la ville dans la prière."},
                {"titre": "Évangélisation", "texte": "Aller vers les autres pour partager la bonne nouvelle."},
            ],
            "servir": {
                "actif": True,
                "sur": "Servir Dieu",
                "titre": "7 bénédictions que tu vivras en servant",
                "video": "https://youtu.be/8qt8aNj4050",
                "image": "",
                "points": [
                    {"titre": "Vous êtes membre", "texte": "de la grande famille ICC ?"},
                    {"titre": "Vous avez validé", "texte": "le 101 du PCNC ?"},
                    {"titre": "Vous désirez servir Dieu", "texte": "et écrire une part de l'histoire ?"},
                ],
                "conclusion": "Alors rejoignez une armée de serviteurs qui œuvrent pour l'expansion du Royaume de Dieu !",
                "bouton": "Je veux servir",
                "lien": "",
            },
            "cta_titre": "Voulez-vous devenir STAR ?",
            "cta_texte": "Contactez-nous pour découvrir le département qui vous correspond.",
            "telephone": "+33 6 50 60 71 33",
        },
        "competences": {
            "titre": "Nos compétences", "sur": "Des professionnels à votre écoute",
            "accroche": "Quel que soit votre besoin, des professionnels de l'église sont là pour vous aider et vous écouter.",
            "texte": (
                "L'église regorge de talents. « Nos compétences » rassemble les métiers, les études et les savoir-faire "
                "des membres d'Impact Centre Chrétien : un étudiant y trouve quelqu'un de son domaine pour être conseillé, "
                "une famille trouve un artisan de confiance, et chacun sait vers qui se tourner. "
                "Vous avez une compétence à partager ? Ajoutez votre fiche en quelques minutes."),
            "image": "/site/assemblee.webp", "noir_blanc": False,
            "points": [
                {"titre": "Trouver", "texte": "Cherchez un métier ou un domaine : santé, droit, bâtiment, numérique…"},
                {"titre": "Contacter", "texte": "Appelez ou écrivez directement aux personnes qui l'ont accepté."},
                {"titre": "Partager", "texte": "Ajoutez vos compétences pour servir à votre tour."},
            ],
            "cta_titre": "Vous avez une compétence à partager ?",
            "cta_texte": "Rejoignez l'annuaire : votre fiche apparaît dès l'envoi, et vous choisissez si votre contact est visible.",
            "telephone": "+33 6 50 60 71 33",
        },
    },
    "formations": {
        "titre": "Nos formations",
        "texte": "Notre désir : vous accompagner dans votre parcours pour faire de vous de véritables disciples de Christ.",
        "liste": [
            {"id": "pcnc", "sigle": "PCNC", "nom": "Parcours de croissance des nouvelles créations",
             "description": "Les bases de la vie chrétienne pour bien démarrer et grandir dans la foi.",
             "logo": "", "lien": "", "statut": "disponible"},
            {"id": "acb", "sigle": "ACB", "nom": "Au cœur de la Bible",
             "description": "Plonger au cœur des Écritures pour mieux connaître Dieu.",
             "logo": "", "lien": "", "statut": "bientot"},
        ],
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
    # Petits titres de la page d'accueil
    "libelles": {"bouton_rejoindre": "Nous rejoindre", "bienvenue_sur": "Bienvenue", "programme_sur": "Chaque semaine",
                 "evenements_sur": "My Events Church", "evenements_bouton": "Voir les événements",
                 "extensions_sur": "Une famille, plusieurs adresses", "contact_sur": "Venez nous voir", "contact_titre": "Nous trouver"},
    # « La vie de l'église » : enseignements YouTube et photos. Vide = les photos de « galerie ».
    "vie": {"sur": "La vie de l'église", "titre": "Louer, prier, grandir ensemble", "texte": "", "elements": []},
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
    "expansions_titre": "Nos extensions",
    "expansions_texte": "Une famille, plusieurs adresses : retrouvez l'église la plus proche de chez vous.",
    "expansions": [
        {"id": "besancon", "nom": "Impact Centre Chrétien Besançon", "ville": "Besançon", "adresse": "Besançon",
         "telephone": "", "responsable": "", "horaires": "Culte le dimanche", "description": "",
         "affiche": "/site/predication.webp", "lat": 47.2378, "lng": 6.0241, "actif": True},
    ],
}

_CHAMPS = set(DEFAUT)
VERSION = 3  # monter quand une section par défaut est refaite
REFAITES = ("leaders", "vision")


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
    enregistre = dict((doc or {}).get("contenu") or {})
    if (doc or {}).get("version", 1) < VERSION:
        for k in REFAITES:
            enregistre.pop(k, None)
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


@router.get("/site/fi")
async def familles_impact(response: Response):
    """
    Familles d'Impact pour la carte du site. Avec « détails complets » (réglable dans l'Hyper Admin) :
    position exacte, adresse, photos et pilotes, comme la carte « Trouver ma FI » ; sinon position arrondie (~1 km).
    """
    response.headers["Cache-Control"] = "public, max-age=300, s-maxage=300"
    complet = bool(((await _contenu()).get("pages") or {}).get("fi", {}).get("details_complets", True))
    fis = await db.familles_impact.find({"latitude": {"$exists": True, "$ne": None}}, {"_id": 0}).to_list(length=None)
    pilotes, membres = {}, {}
    if complet and fis:
        for p in await db.fi_pilotes.find({}, {"_id": 0}).to_list(length=None):
            pilotes.setdefault(p.get("fi_id"), []).append(
                {"prenom": p.get("prenom") or "", "nom": p.get("nom") or "", "telephone": p.get("telephone") or ""})
        for m in await db.fi_membres.find({}, {"_id": 0, "fi_id": 1}).to_list(length=None):
            membres[m.get("fi_id")] = membres.get(m.get("fi_id"), 0) + 1
    sortie = []
    for fi in fis:
        try:
            lat, lng = float(fi["latitude"]), float(fi["longitude"])
        except (KeyError, TypeError, ValueError):
            continue
        horaires = fi.get("horaires") or (
            f"{fi['heure_debut']} - {fi.get('heure_fin') or ''}".strip(" -") if fi.get("heure_debut") else "")
        e = {"id": fi.get("id"), "nom": fi.get("nom") or "Famille d'Impact", "ville": fi.get("ville") or "",
             "horaires": horaires, "tranche_age": fi.get("tranche_age") or ""}
        if complet:
            e.update(lat=lat, lng=lng, adresse=fi.get("adresse") or "",
                     photos=[x for x in (fi.get("photos") or []) if isinstance(x, str) and x.startswith(("http", "/"))][:6],
                     pilotes=pilotes.get(fi.get("id"), []), membres=membres.get(fi.get("id"), 0))
        else:
            e.update(lat=round(lat, 2), lng=round(lng, 2))
        sortie.append(e)
    return {"familles": sortie, "details": complet}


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
            {"$set": {"id": "site", "contenu": contenu, "version": VERSION, "maj": datetime.now(timezone.utc).isoformat()}},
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


# --------------------------------------------------------------------------- Nos compétences (Matrice) : modération

class _Visible(BaseModel):
    visible: bool


@router.get("/hyper/site/competences")
async def competences_liste(_: dict = Depends(hyper)):
    docs = await db.competences.find({}, {"_id": 0, "photo": 0}).to_list(5000)
    docs.sort(key=lambda d: d.get("created_at") or "", reverse=True)
    return docs


@router.put("/hyper/site/competences/{cid}/visibilite")
async def competences_visibilite(cid: str, v: _Visible, _: dict = Depends(hyper)):
    if not await db.competences.find_one({"id": cid}, {"_id": 0, "id": 1}):
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    await db.competences.update_one({"id": cid}, {"$set": {"visible": v.visible}})
    await _noter("competence_visibilite", fiche=cid, visible=v.visible)
    return {"ok": True}


@router.delete("/hyper/site/competences/{cid}")
async def competences_supprimer(cid: str, _: dict = Depends(hyper)):
    if not await db.competences.find_one({"id": cid}, {"_id": 0, "id": 1}):
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    await db.competences.delete_one({"id": cid})
    await _noter("competence_supprimee", fiche=cid)
    return {"ok": True}
