"""
STARS — plannings d'événement à remplir par lien.

Un responsable crée un planning (ex. « Planning de service Nuit de la Traversée ») pour sa ville et copie son lien.
Chaque STAR ouvre le lien, choisit son département, son nom (ou l'écrit s'il n'est pas dans la liste),
son rôle et un commentaire. Le tableau de bord STARS affiche le planning complet, exportable en PDF.

Nouvelles collections uniquement : « stars_collectes » (les plannings) et « stars_collecte_reponses » (les inscriptions).
"""
import asyncio
import secrets
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from routers.stars_programme import CULTES_DEFAUT, DEPARTEMENTS_BASE, _auteur, _date, _ville, departements_masques
from utils.auth import get_current_user
from utils.database import db

router = APIRouter()

_MAX_TEXTE = 300


def _maintenant() -> str:
    return datetime.now(timezone.utc).isoformat()


def _propre(t: Optional[str], n: int = _MAX_TEXTE) -> str:
    return " ".join((t or "").split())[:n]


def _liste(l: Optional[List[str]], n: int = 40) -> List[str]:
    return list(dict.fromkeys(_propre(x, 80) for x in (l or []) if x and _propre(x, 80)))[:n]


TYPES_QUESTION = {"oui_non", "choix", "texte"}


class Question(BaseModel):
    id: Optional[str] = None
    texte: str = ""
    type: str = "oui_non"          # « oui_non », « choix » (liste) ou « texte » (réponse libre)
    options: List[str] = Field(default_factory=list)
    obligatoire: bool = False


def _questions(qs: Optional[List[Question]]) -> List[dict]:
    """Questions personnalisées d'un lien, nettoyées (10 au plus)."""
    sortie = []
    for q in (qs or [])[:10]:
        texte = _propre(q.texte, 200)
        if not texte:
            continue
        type_ = q.type if q.type in TYPES_QUESTION else "oui_non"
        options = list(dict.fromkeys(_propre(o, 60) for o in q.options if _propre(o, 60)))[:20] if type_ == "choix" else []
        if type_ == "choix" and len(options) < 2:
            raise HTTPException(status_code=400, detail=f"La question « {texte} » doit proposer au moins deux choix.")
        qid = q.id if q.id and len(q.id) <= 40 and q.id.replace("-", "").isalnum() else uuid.uuid4().hex[:10]
        sortie.append({"id": qid, "texte": texte, "type": type_, "options": options, "obligatoire": bool(q.obligatoire)})
    return sortie


def _valeurs_questions(c: dict, valeurs: Optional[dict], verifier: bool) -> dict:
    """Garde les réponses valides aux questions du lien ; « verifier » impose les questions obligatoires."""
    propres = {}
    for q in c.get("questions") or []:
        v = (valeurs or {}).get(q["id"])
        v = _propre(v if isinstance(v, str) else "", 300)
        if q["type"] == "oui_non" and v not in ("oui", "non"):
            v = ""
        if q["type"] == "choix" and v not in q["options"]:
            v = ""
        if v:
            propres[q["id"]] = v
        elif verifier and q.get("obligatoire"):
            raise HTTPException(status_code=400, detail=f"Répondez à la question : « {q['texte']} »")
    return propres


async def _departements_ville(ville: str) -> List[str]:
    """Départements connus pour la ville (base, STARS recensées, départements ajoutés)."""
    stars, custom, masques = await asyncio.gather(
        db.stars.find({"ville": ville}, {"_id": 0, "departements": 1}).to_list(None),
        db.stars_departements_custom.find({}, {"_id": 0, "nom": 1}).to_list(None),
        departements_masques(ville))
    noms = set(DEPARTEMENTS_BASE) | {c.get("nom") for c in custom}
    for s in stars:
        noms |= set(s.get("departements") or [])
    return sorted((n for n in noms if n and not n.startswith("EJP") and n not in masques), key=str.lower)


async def _collecte(cid: str, user: dict) -> dict:
    c = await db.stars_collectes.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Planning introuvable.")
    # Accès ville et Key User / STARS : uniquement les plannings de leur ville
    limite = user.get("acces") == "ville" or user.get("role") == "responsable_eglise"
    if limite and user.get("city") and c["ville"] != user.get("city"):
        raise HTTPException(status_code=404, detail="Planning introuvable.")
    return c


# --------------------------------------------------------------------------- gestion (connecté)

class NouvelleCollecte(BaseModel):
    ville: Optional[str] = None
    type: str = "evenement"   # « dimanche » (culte) ou « evenement » (événement spécial)
    planning_service: bool = True   # les inscriptions vont dans le planning de service à cette date
    planning_public: bool = True    # bouton « Voir le planning » sur le lien
    question_badge: bool = True     # question « Avez-vous votre badge de service ? »
    questions: List[Question] = Field(default_factory=list)   # questions personnalisées
    titre: str
    description: str = ""
    date: Optional[str] = None
    departements: List[str] = Field(default_factory=list)  # vide : tous les départements
    moments: List[str] = Field(default_factory=list)       # créneaux facultatifs (ex. « Samedi 20h-minuit »)
    roles: List[str] = Field(default_factory=list)         # rôles proposés (ex. Régie, Cadreur)


class MajCollecte(BaseModel):
    type: Optional[str] = None
    planning_service: Optional[bool] = None
    planning_public: Optional[bool] = None
    question_badge: Optional[bool] = None
    questions: Optional[List[Question]] = None
    titre: Optional[str] = None
    description: Optional[str] = None
    date: Optional[str] = None
    departements: Optional[List[str]] = None
    moments: Optional[List[str]] = None
    roles: Optional[List[str]] = None
    actif: Optional[bool] = None
    badge: Optional[dict] = None   # modèle de badge de l'événement : modele, titre1, titre2, evenement, logo


@router.get("/stars/programme/collectes")
async def lister(ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    collectes, depts = await asyncio.gather(db.stars_collectes.find({"ville": v}, {"_id": 0}).to_list(None), _departements_ville(v))
    reps = await db.stars_collecte_reponses.find({"collecte_id": {"$in": [c["id"] for c in collectes]}},
                                                 {"_id": 0, "collecte_id": 1, "badge": 1, "statut": 1}).to_list(None) if collectes else []
    nb, sans, conf = {}, {}, {}
    for r in reps:
        if r.get("statut") == "a_valider":
            conf[r["collecte_id"]] = conf.get(r["collecte_id"], 0) + 1
        nb[r["collecte_id"]] = nb.get(r["collecte_id"], 0) + 1
        if r.get("badge") == "non":
            sans[r["collecte_id"]] = sans.get(r["collecte_id"], 0) + 1
    for c in collectes:
        c["inscriptions"] = nb.get(c["id"], 0)
        c["sans_badge"] = sans.get(c["id"], 0)
        c["conflits"] = conf.get(c["id"], 0)
        c.setdefault("question_badge", True)
    return {"ville": v, "collectes": sorted(collectes, key=lambda c: c.get("cree_le", ""), reverse=True),
            "departements": depts}


@router.post("/stars/programme/collectes")
async def creer(data: NouvelleCollecte, user: dict = Depends(get_current_user)):
    v = _ville(user, data.ville)
    titre = _propre(data.titre, 120)
    if not titre:
        raise HTTPException(status_code=400, detail="Donnez un titre au planning.")
    type_ = "dimanche" if data.type == "dimanche" else "evenement"
    if data.planning_service and not data.date:
        raise HTTPException(status_code=400, detail="Choisissez la date pour l'ajouter au planning de service.")
    moments = _liste(data.moments) or (list(CULTES_DEFAUT) if type_ == "dimanche" else [])
    doc = {
        "id": uuid.uuid4().hex, "jeton": secrets.token_urlsafe(9), "ville": v, "titre": titre, "type": type_,
        "planning_service": bool(data.planning_service), "planning_public": bool(data.planning_public),
        "question_badge": bool(data.question_badge), "questions": _questions(data.questions),
        "description": _propre(data.description, 600), "date": _date(data.date) if data.date else "",
        "departements": _liste(data.departements, 80), "moments": moments, "roles": _liste(data.roles, 60),
        "actif": True, "cree_le": _maintenant(), "cree_par": _auteur(user),
    }
    await db.stars_collectes.insert_one(dict(doc))
    doc["inscriptions"] = 0
    return doc


@router.put("/stars/programme/collectes/{cid}")
async def modifier(cid: str, data: MajCollecte, user: dict = Depends(get_current_user)):
    c = await _collecte(cid, user)
    maj = {}
    if data.titre is not None:
        if not _propre(data.titre, 120):
            raise HTTPException(status_code=400, detail="Donnez un titre au planning.")
        maj["titre"] = _propre(data.titre, 120)
    if data.description is not None:
        maj["description"] = _propre(data.description, 600)
    if data.date is not None:
        maj["date"] = _date(data.date) if data.date else ""
    for k, n in (("departements", 80), ("moments", 40), ("roles", 60)):
        if getattr(data, k) is not None:
            maj[k] = _liste(getattr(data, k), n)
    if data.actif is not None:
        maj["actif"] = bool(data.actif)
    if data.type is not None:
        maj["type"] = "dimanche" if data.type == "dimanche" else "evenement"
    if data.questions is not None:
        maj["questions"] = _questions(data.questions)
    for k in ("planning_service", "planning_public", "question_badge"):
        if getattr(data, k) is not None:
            maj[k] = bool(getattr(data, k))
    badge_seul = bool(data.badge is not None and not maj)
    if data.badge is not None:
        b = data.badge or {}
        logo = str(b.get("logo") or "")
        if logo and not (logo.startswith("/badges/") or (logo.startswith("data:image/") and len(logo) <= 700_000)):
            raise HTTPException(status_code=400, detail="Logo trop lourd : choisissez une image plus petite.")
        maj["badge"] = {"modele": "evenement",
                        "titre1": _propre(str(b.get("titre1") or ""), 20), "titre2": _propre(str(b.get("titre2") or ""), 24),
                        "evenement": _propre(str(b.get("evenement") or ""), 60), "logo": logo}
    nouveau = {**c, **maj}
    if badge_seul:
        maj["maj_le"] = _maintenant()
        await db.stars_collectes.update_one({"id": c["id"]}, {"$set": maj})
        return {**c, **maj}
    if nouveau.get("planning_service") and not nouveau.get("date"):
        raise HTTPException(status_code=400, detail="Choisissez la date pour l'ajouter au planning de service.")
    if maj:
        maj["maj_le"] = _maintenant()
        await db.stars_collectes.update_one({"id": c["id"]}, {"$set": maj})
        await synchroniser(c, nouveau)
    return {**c, **maj}


@router.delete("/stars/programme/collectes/{cid}")
async def supprimer(cid: str, user: dict = Depends(get_current_user)):
    c = await _collecte(cid, user)
    await synchroniser(c, None)  # retire ses créneaux du planning de service
    await db.stars_collecte_reponses.delete_many({"collecte_id": c["id"]})
    await db.stars_collectes.delete_one({"id": c["id"]})
    return {"ok": True}


async def _avec_prenom_nom(reps: List[dict], ville: str) -> List[dict]:
    """Ajoute « prenom » et « nom_famille » : ceux de la fiche STAR, sinon le premier mot puis le reste du nom écrit."""
    ids = list({r["star_id"] for r in reps if r.get("star_id")})
    fiches = {s["id"]: s for s in await db.stars.find({"id": {"$in": ids}, "ville": ville}, {"_id": 0, "id": 1, "prenom": 1, "nom": 1}).to_list(None)} if ids else {}
    for r in reps:
        f = fiches.get(r.get("star_id"))
        if f and (f.get("prenom") or f.get("nom")):
            r["prenom"], r["nom_famille"] = (f.get("prenom") or "").strip(), (f.get("nom") or "").strip()
        else:
            mots = (r.get("nom") or "").split()
            r["prenom"], r["nom_famille"] = (mots[0] if mots else ""), " ".join(mots[1:])
    return reps


@router.get("/stars/programme/collectes/{cid}/reponses")
async def reponses(cid: str, user: dict = Depends(get_current_user)):
    c = await _collecte(cid, user)
    reps = await db.stars_collecte_reponses.find({"collecte_id": c["id"]}, {"_id": 0}).to_list(None)
    reps.sort(key=lambda r: (r.get("departement", "").lower(), r.get("nom", "").lower()))
    return {"collecte": c, "reponses": await _avec_prenom_nom(reps, c["ville"])}


class Reponse(BaseModel):
    departement: str
    star_id: Optional[str] = None
    nom: str = ""
    role: str = ""
    commentaire: str = ""
    moments: List[str] = Field(default_factory=list)
    badge: str = ""   # « oui » / « non » : a son badge de service ce jour-là
    questions: dict = Field(default_factory=dict)   # réponses aux questions personnalisées {id: réponse}
    confirmer: bool = False   # la personne confirme vouloir s'inscrire une nouvelle fois
    corriger_fiche: bool = False   # modification par un responsable : déplacer aussi le département dans la fiche STAR


def _cle_nom(t: str) -> str:
    import unicodedata
    t = unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()
    return " ".join(sorted(t.replace("-", " ").split()))


async def _star_meme_nom(ville: str, nom: str) -> Optional[dict]:
    """STAR de la ville qui porte ce nom (prénom et nom dans n'importe quel ordre, sans tenir compte des accents)."""
    cle = _cle_nom(nom)
    if not cle:
        return None
    for s in await db.stars.find({"ville": ville}, {"_id": 0, "id": 1, "prenom": 1, "nom": 1, "departements": 1}).to_list(None):
        complet = f"{(s.get('prenom') or '').strip()} {(s.get('nom') or '').strip()}".strip()
        if _cle_nom(complet) == cle:
            return {**s, "complet": complet}
    return None


async def _ajouter_dept(star: dict, dept: str) -> None:
    if dept not in (star.get("departements") or []):
        await db.stars.update_one({"id": star["id"]}, {"$set": {"departements": (star.get("departements") or []) + [dept]}})


async def _creer_star(ville: str, nom: str, dept: str, auteur: str) -> str:
    mots = nom.split()
    prenom, nom_famille = (mots[0], " ".join(mots[1:])) if len(mots) > 1 else (nom, "")
    sid = str(uuid.uuid4())
    await db.stars.insert_one({"id": sid, "prenom": prenom, "nom": nom_famille, "jour_naissance": None, "mois_naissance": None,
                               "departements": [dept], "ville": ville, "statut": "actif", "created_at": _maintenant(),
                               "source": "planning_lien", "cree_par": auteur})
    return sid


async def _star_depuis_nom(ville: str, nom: str, dept: str, auteur: str):
    """Ajout par un responsable : un nom connu reprend la fiche existante, sinon une fiche STAR est créée."""
    s = await _star_meme_nom(ville, nom)
    if s:
        await _ajouter_dept(s, dept)
        return s["id"], s["complet"] or nom
    return await _creer_star(ville, nom, dept, auteur), nom


async def _inscriptions_de(c: dict, star_id: Optional[str], nom: str, sauf: Optional[str] = None) -> List[dict]:
    """Inscriptions déjà faites sur ce planning par la même personne (même STAR ou même nom)."""
    cle = _cle_nom(nom)
    sortie = []
    for x in await db.stars_collecte_reponses.find({"collecte_id": c["id"]}, {"_id": 0}).to_list(None):
        if x["id"] == sauf:
            continue
        if (star_id and (x.get("star_id") == star_id or any(k.get("star_id") == star_id for k in x.get("conflits") or []))) \
                or (cle and _cle_nom(x.get("nom", "")) == cle):
            sortie.append(x)
    return sortie


async def _enregistrer(c: dict, r: Reponse, auteur: str, rid: Optional[str] = None, verifier: bool = False) -> dict:
    """
    verifier=True (lien public) : une personne déjà inscrite sur ce planning est prévenue (409) ; si elle confirme,
    sa nouvelle inscription attend la décision d'un responsable. Un nom écrit à la main qui correspond à une STAR
    existante attend aussi la décision (même personne ou personne différente). Rien n'est fusionné tout seul.
    """
    dept = _propre(r.departement, 80)
    if not dept:
        raise HTTPException(status_code=400, detail="Choisissez votre département.")
    if c.get("departements") and dept not in c["departements"]:
        raise HTTPException(status_code=400, detail="Ce département ne fait pas partie de ce planning.")
    nom, star_id = _propre(r.nom, 80), None
    if r.star_id:
        s = await db.stars.find_one({"id": r.star_id, "ville": c["ville"]}, {"_id": 0, "id": 1, "prenom": 1, "nom": 1})
        if s:
            star_id = s["id"]
            nom = f"{(s.get('prenom') or '').strip()} {(s.get('nom') or '').strip()}".strip() or nom
    if not nom:
        raise HTTPException(status_code=400, detail="Indiquez votre nom.")
    conflits = []
    if not star_id and verifier and not rid:
        meme = await _star_meme_nom(c["ville"], nom)
        if meme:
            conflits.append({"type": "star_existante", "star_id": meme["id"], "star_nom": meme["complet"],
                             "star_departements": meme.get("departements") or []})
        else:
            star_id = await _creer_star(c["ville"], nom, dept, auteur)
    elif not star_id:
        star_id, nom = await _star_depuis_nom(c["ville"], nom, dept, auteur)
    if verifier and not rid:
        deja = await _inscriptions_de(c, star_id or (conflits[0]["star_id"] if conflits else None), nom)
        if deja and not r.confirmer:
            raise HTTPException(status_code=409, detail={
                "code": "deja_inscrit", "message": "Vous êtes déjà inscrit(e) sur ce planning.",
                "inscriptions": [{"departement": x["departement"], "moments": x.get("moments", []), "role": x.get("role", "")} for x in deja]})
        if deja:
            conflits.append({"type": "doublon", "avec": [x["id"] for x in deja]})
    moments = [m for m in _liste(r.moments) if not c.get("moments") or m in c["moments"]]
    doc = {"collecte_id": c["id"], "departement": dept, "star_id": star_id, "nom": nom,
           "role": _propre(r.role, 80), "commentaire": _propre(r.commentaire, 500), "moments": moments,
           "badge": r.badge if r.badge in ("oui", "non") else "",
           "questions": _valeurs_questions(c, r.questions, verifier)}
    if conflits:
        doc.update(id=uuid.uuid4().hex, cree_le=_maintenant(), cree_par=auteur, statut="a_valider", conflits=conflits)
        await db.stars_collecte_reponses.insert_one(dict(doc))
        return {**doc, "mise_a_jour": False}
    # Ajout par un responsable : une même personne n'apparaît qu'une fois par département (la réponse est mise à jour)
    existant = None
    if rid:
        existant = await db.stars_collecte_reponses.find_one({"id": rid, "collecte_id": c["id"]}, {"_id": 0})
        if not existant:
            raise HTTPException(status_code=404, detail="Inscription introuvable.")
    else:
        cle = {"collecte_id": c["id"], "departement": dept, **({"star_id": star_id} if star_id else {"nom": nom})}
        existant = await db.stars_collecte_reponses.find_one(cle, {"_id": 0})
    if existant:
        doc.update(maj_le=_maintenant(), maj_par=auteur)
        await db.stars_collecte_reponses.update_one({"id": existant["id"]}, {"$set": doc})
        return {**existant, **doc, "mise_a_jour": True}
    doc.update(id=uuid.uuid4().hex, cree_le=_maintenant(), cree_par=auteur)
    await db.stars_collecte_reponses.insert_one(dict(doc))
    return {**doc, "mise_a_jour": False}


@router.post("/stars/programme/collectes/{cid}/reponses")
async def ajouter_reponse(cid: str, r: Reponse, user: dict = Depends(get_current_user)):
    c = await _collecte(cid, user)
    doc = await _enregistrer(c, r, _auteur(user))
    await synchroniser(c, c)
    return doc


@router.put("/stars/programme/collectes/{cid}/reponses/{rid}")
async def modifier_reponse(cid: str, rid: str, r: Reponse, user: dict = Depends(get_current_user)):
    c = await _collecte(cid, user)
    avant = await db.stars_collecte_reponses.find_one({"id": rid, "collecte_id": c["id"]}, {"_id": 0})
    if not avant:
        raise HTTPException(status_code=404, detail="Inscription introuvable.")
    if not r.questions:
        r.questions = avant.get("questions") or {}
    doc = await _enregistrer(c, r, _auteur(user), rid)
    ancien, nouveau = avant.get("departement"), doc.get("departement")
    if ancien != nouveau:
        await db.stars_collecte_decisions.insert_one({"id": uuid.uuid4().hex, "collecte_id": c["id"], "reponse_id": rid,
                                                      "nom": doc.get("nom"), "le": _maintenant(), "par": _auteur(user),
                                                      "action": "changer_departement", "de": ancien, "vers": nouveau,
                                                      "fiche_corrigee": bool(r.corriger_fiche)})
        if r.corriger_fiche and doc.get("star_id"):
            s = await db.stars.find_one({"id": doc["star_id"], "ville": c["ville"]}, {"_id": 0, "id": 1, "departements": 1})
            if s:
                depts = [d for d in (s.get("departements") or []) if d != ancien]
                if nouveau not in depts:
                    depts.append(nouveau)
                await db.stars.update_one({"id": s["id"]}, {"$set": {"departements": depts}})
    await synchroniser(c, c)
    return doc


class Decision(BaseModel):
    action: str = "valider"            # « valider » ou « refuser » (supprime cette inscription)
    star: Optional[str] = None         # nom déjà connu : « meme » (même personne) ou « nouvelle » (créer une STAR)
    doublon: Optional[str] = None      # déjà inscrit : « garder » (les deux) ou « remplacer » (retire les autres)


@router.post("/stars/programme/collectes/{cid}/reponses/{rid}/decider")
async def decider(cid: str, rid: str, d: Decision, user: dict = Depends(get_current_user)):
    """Le responsable tranche une inscription en conflit."""
    c = await _collecte(cid, user)
    x = await db.stars_collecte_reponses.find_one({"id": rid, "collecte_id": c["id"]}, {"_id": 0})
    if not x:
        raise HTTPException(status_code=404, detail="Inscription introuvable.")
    trace = {"collecte_id": c["id"], "reponse_id": rid, "nom": x.get("nom"), "le": _maintenant(), "par": _auteur(user), **d.model_dump()}
    if d.action == "refuser":
        await db.stars_collecte_reponses.delete_one({"id": rid})
        await db.stars_collecte_decisions.insert_one({"id": uuid.uuid4().hex, **trace})
        await synchroniser(c, c)
        return {"ok": True, "supprime": True}
    maj = {"statut": "valide", "conflits": [], "decide_le": _maintenant(), "decide_par": _auteur(user)}
    for k in x.get("conflits") or []:
        if k["type"] == "star_existante":
            if d.star not in ("meme", "nouvelle"):
                raise HTTPException(status_code=400, detail="Dites s'il s'agit de la même personne.")
            if d.star == "meme":
                s = await db.stars.find_one({"id": k["star_id"], "ville": c["ville"]}, {"_id": 0, "id": 1, "prenom": 1, "nom": 1, "departements": 1})
                if not s:
                    raise HTTPException(status_code=404, detail="Cette STAR n'existe plus.")
                await _ajouter_dept(s, x["departement"])
                maj.update(star_id=s["id"], nom=f"{(s.get('prenom') or '').strip()} {(s.get('nom') or '').strip()}".strip() or x["nom"])
            else:
                maj["star_id"] = await _creer_star(c["ville"], x["nom"], x["departement"], _auteur(user))
        if k["type"] == "doublon":
            if d.doublon not in ("garder", "remplacer"):
                raise HTTPException(status_code=400, detail="Choisissez de garder les deux inscriptions ou de remplacer l'ancienne.")
            if d.doublon == "remplacer":
                await db.stars_collecte_reponses.delete_many({"collecte_id": c["id"], "id": {"$in": k.get("avec") or []}})
    await db.stars_collecte_reponses.update_one({"id": rid}, {"$set": maj})
    await db.stars_collecte_decisions.insert_one({"id": uuid.uuid4().hex, **trace})
    await synchroniser(c, c)
    return {"ok": True, "supprime": False}


@router.delete("/stars/programme/collectes/{cid}/reponses/{rid}")
async def supprimer_reponse(cid: str, rid: str, user: dict = Depends(get_current_user)):
    c = await _collecte(cid, user)
    await db.stars_collecte_reponses.delete_one({"id": rid, "collecte_id": c["id"]})
    await synchroniser(c, c)
    return {"ok": True}


# --------------------------------------------------------------------------- lien avec le planning de service

async def synchroniser(avant: dict, apres: Optional[dict]) -> None:
    """
    Reporte les inscriptions d'un planning dans le planning de service (collection « stars_services »)
    à sa date. Seuls les créneaux marqués de ce planning (« source ») sont remplacés : les créneaux saisis
    à la main dans le planning de service ne sont jamais touchés.
    avant : le planning tel qu'il était (pour retirer ses créneaux de l'ancienne date) ; apres : None pour tout retirer.
    """
    cid = avant["id"]
    # 1. Retirer les créneaux de ce planning partout où ils étaient (ancienne date et nouvelle)
    dates = {d for d in (avant.get("date"), (apres or {}).get("date")) if d}
    await db.precharger("stars_services")  # une lecture, puis toutes les écritures sans relire
    retraits = []
    for d in dates:
        for svc in await db.stars_services.find({"ville": avant["ville"], "date": d}, {"_id": 0}).to_list(None):
            garde = [cr for cr in svc.get("creneaux") or [] if cr.get("source") != cid]
            if len(garde) == len(svc.get("creneaux") or []):
                continue
            if garde:
                retraits.append(db.stars_services.update_one({"id": svc["id"]}, {"$set": {"creneaux": garde, "updated_at": _maintenant()}}))
            else:
                retraits.append(db.stars_services.delete_one({"id": svc["id"]}))
    await asyncio.gather(*retraits)  # documents différents : écritures envoyées en même temps
    if not apres or not apres.get("planning_service") or not apres.get("date"):
        return
    # 2. Reconstruire ses créneaux à la date du planning, département par département
    reps = [x for x in await db.stars_collecte_reponses.find({"collecte_id": cid}, {"_id": 0}).to_list(None)
            if x.get("statut") != "a_valider"]
    par_dept: dict = {}
    for r in reps:
        par_dept.setdefault(r["departement"], []).append(r)
    culte_defaut = "Culte 1" if apres.get("type") == "dimanche" else apres["titre"][:60]
    ecritures = []
    for dept, liste in par_dept.items():
        creneaux: dict = {}
        for r in liste:
            for m in (r.get("moments") or [culte_defaut]):
                cle = (m[:60], (r.get("role") or "Service")[:80])
                cr = creneaux.setdefault(cle, {"culte": cle[0], "poste": cle[1], "star_ids": [], "note": [], "source": cid})
                if r.get("star_id"):
                    if r["star_id"] not in cr["star_ids"]:
                        cr["star_ids"].append(r["star_id"])
                else:
                    cr["note"].append(r["nom"])
        nouveaux = []
        for cr in creneaux.values():
            notes = [f"Aussi : {', '.join(cr['note'])}"] if cr["note"] else []
            nouveaux.append({**cr, "note": " · ".join(notes + [f"Via le lien « {apres['titre'][:60]} »"])[:300]})
        sid = f"{apres['ville']}|{dept}|{apres['date']}"
        svc = await db.stars_services.find_one({"id": sid}, {"_id": 0})
        existants = [cr for cr in (svc or {}).get("creneaux") or [] if cr.get("source") != cid]
        doc = {"id": sid, "ville": apres["ville"], "departement": dept, "date": apres["date"],
               "creneaux": existants + nouveaux, "updated_at": _maintenant(), "updated_by": "lien de planning"}
        ecritures.append(db.stars_services.update_one({"id": sid}, {"$set": doc}, upsert=True))
    await asyncio.gather(*ecritures)


# --------------------------------------------------------------------------- lien public (sans connexion)

async def _publique(jeton: str) -> dict:
    c = await db.stars_collectes.find_one({"jeton": jeton}, {"_id": 0}) if jeton and len(jeton) <= 40 else None
    if not c:
        raise HTTPException(status_code=404, detail="Ce lien de planning n'existe pas ou a été supprimé.")
    return c


@router.get("/public/stars-planning/{jeton}")
async def lire_public(jeton: str):
    c = await _publique(jeton)

    async def _depts():
        return c.get("departements") or await _departements_ville(c["ville"])
    depts, stars, reps = await asyncio.gather(
        _depts(),
        db.stars.find({"ville": c["ville"], "statut": {"$ne": "inactif"}},
                      {"_id": 0, "id": 1, "prenom": 1, "nom": 1, "departements": 1}).to_list(None),
        db.stars_collecte_reponses.find({"collecte_id": c["id"], "statut": {"$ne": "a_valider"}},
                                        {"_id": 0, "departement": 1, "nom": 1, "role": 1, "moments": 1, "star_id": 1, "badge": 1}).to_list(None))
    membres = {d: [] for d in depts}
    for s in stars:
        for d in s.get("departements") or []:
            if d in membres:
                membres[d].append({"id": s["id"], "nom": f"{(s.get('prenom') or '').strip()} {(s.get('nom') or '').strip()}".strip()})
    for d in membres:
        membres[d].sort(key=lambda x: x["nom"].lower())
    inscrits = {}
    for r in (await _avec_prenom_nom(reps, c["ville"]) if c.get("planning_public", True) else []):
        inscrits.setdefault(r["departement"], []).append({"nom": r["nom"], "prenom": r["prenom"], "nom_famille": r["nom_famille"],
                                                         "role": r.get("role", ""), "moments": r.get("moments", []),
                                                         "badge": r.get("badge", "")})
    return {
        "titre": c["titre"], "description": c.get("description", ""), "date": c.get("date", ""), "ville": c["ville"],
        "actif": c.get("actif", True), "moments": c.get("moments", []), "roles": c.get("roles", []),
        "type": c.get("type", "evenement"), "planning_public": c.get("planning_public", True),
        "question_badge": c.get("question_badge", True), "questions": c.get("questions") or [],
        "departements": [{"nom": d, "membres": membres.get(d, []), "inscrits": inscrits.get(d, [])} for d in depts],
    }


@router.post("/public/stars-planning/{jeton}")
async def repondre_public(jeton: str, r: Reponse):
    c = await _publique(jeton)
    if not c.get("actif", True):
        raise HTTPException(status_code=403, detail="Les inscriptions à ce planning sont fermées.")
    if await db.stars_collecte_reponses.count_documents({"collecte_id": c["id"]}) >= 2000:
        raise HTTPException(status_code=429, detail="Ce planning est complet.")
    if c.get("question_badge", True) and r.badge not in ("oui", "non"):
        raise HTTPException(status_code=400, detail="Dites-nous si vous avez votre badge de service.")
    doc = await _enregistrer(c, r, "lien public", verifier=True)
    await synchroniser(c, c)
    return {"ok": True, "mise_a_jour": doc["mise_a_jour"], "nom": doc["nom"], "departement": doc["departement"],
            "a_valider": doc.get("statut") == "a_valider"}
