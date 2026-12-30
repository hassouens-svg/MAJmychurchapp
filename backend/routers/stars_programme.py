"""
STARS — planning de service et agenda annuel (nouveau modèle).

Tout est rattaché à une ville :
- planning de service (collection « stars_services ») : un document par ville, département et date de service,
  avec ses créneaux (culte, poste, STARS affectées). Les conflits (une STAR déjà en service dans un autre
  département le même jour) sont calculés à partir des services de la même ville ;
- réglages (collection « stars_parametres ») : postes et cultes de chaque département ;
- agenda annuel (collection « star_agendas », reprise de l'ancien modèle) : activités datées avec un statut,
  et rendez-vous réguliers (temps de prière, réunions…).

Accès ville : la ville est imposée par la connexion.
"""
import asyncio
import uuid
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from utils.auth import get_current_user
from utils.database import db

router = APIRouter(prefix="/stars/programme")

DEPARTEMENTS_BASE = [
    "MLA", "Accueil", "Soins pastoraux", "Régie", "Sono", "Sainte cène", "Impact junior", "Navette", "Prière",
    "Protocole", "Sécurité", "Communication", "Coordination", "Bergeries", "Formation", "Finance",
    "Ministère des femmes (bureau)", "Ministère des hommes (bureau)", "Impact santé", "Évènementiel/Restauration",
    "Modération",
    "EJP-Prière - Intercession", "EJP-Coordination", "EJP-MLA", "EJP-Sono", "EJP-Modération", "EJP-COM", "EJP-Accueil",
    "EJP-Communion Fraternelle",
]
CULTES_DEFAUT = ["Culte 1", "Culte 2"]
STATUTS = {"planifie", "fait", "pas_fait", "annule"}
FREQUENCES = {"hebdomadaire", "bimensuel", "mensuel"}
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]


def _ville(user: dict, ville: Optional[str]) -> str:
    if user.get("acces") == "ville":
        return user["city"]
    v = (ville or "").strip()
    if not v or v == "all":
        raise HTTPException(status_code=400, detail="Choisissez une ville.")
    return v


def _date(s: str) -> str:
    try:
        return date.fromisoformat(s[:10]).isoformat()
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Date invalide.")


def _auteur(user: dict) -> str:
    return user.get("username") or user.get("acces") or ""


def _maintenant() -> str:
    return datetime.now(timezone.utc).isoformat()


async def departements_masques(ville: str) -> set:
    """Départements retirés des listes de cette ville (rien n'est effacé dans les fiches des STARS)."""
    docs = await db.stars_departements_masques.find({"ville": ville}, {"_id": 0, "nom": 1}).to_list(None)
    return {d.get("nom") for d in docs}


# --------------------------------------------------------------------------- contexte

@router.get("/contexte")
async def contexte(ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    """Départements, STARS et réglages d'une ville : tout ce qu'il faut pour les écrans planning et agenda."""
    v = _ville(user, ville)
    # Lectures indépendantes faites en même temps (une seule attente réseau au lieu de six)
    stars, parametres, custom, agendas, services, masques = await asyncio.gather(
        db.stars.find({"ville": v}, {"_id": 0, "id": 1, "prenom": 1, "nom": 1, "departements": 1, "statut": 1}).to_list(None),
        db.stars_parametres.find({"ville": v}, {"_id": 0}).to_list(None),
        db.stars_departements_custom.find({}, {"_id": 0, "nom": 1}).to_list(None),
        db.star_agendas.find({"ville": v}, {"_id": 0, "departement": 1}).to_list(None),
        db.stars_services.find({"ville": v}, {"_id": 0, "departement": 1}).to_list(None),
        departements_masques(v),
    )
    agenda_depts = {d.get("departement") for d in agendas}
    service_depts = {d.get("departement") for d in services}

    effectifs = {}
    for s in stars:
        for d in s.get("departements") or []:
            effectifs[d] = effectifs.get(d, 0) + 1
    noms = set(DEPARTEMENTS_BASE) | set(effectifs) | {c.get("nom") for c in custom} | agenda_depts | service_depts
    departements = sorted(
        ({"nom": n, "effectif": effectifs.get(n, 0)} for n in noms if n and not n.startswith("EJP") and n not in masques),
        key=lambda d: (-d["effectif"], d["nom"].lower()),
    )
    return {
        "ville": v,
        "departements": departements,
        "stars": sorted(stars, key=lambda s: ((s.get("prenom") or "").lower(), (s.get("nom") or "").lower())),
        "parametres": {p["departement"]: {"postes": p.get("postes", []), "cultes": p.get("cultes") or CULTES_DEFAUT}
                       for p in parametres},
        "cultes_defaut": CULTES_DEFAUT,
    }


class Parametres(BaseModel):
    ville: Optional[str] = None
    departement: str
    postes: List[str] = Field(default_factory=list)
    cultes: List[str] = Field(default_factory=list)


@router.put("/parametres")
async def enregistrer_parametres(data: Parametres, user: dict = Depends(get_current_user)):
    v = _ville(user, data.ville)
    nettoie = lambda l: list(dict.fromkeys(x.strip() for x in l if x and x.strip()))[:40]  # noqa: E731
    doc = {"id": f"{v}|{data.departement}", "ville": v, "departement": data.departement,
           "postes": nettoie(data.postes), "cultes": nettoie(data.cultes) or CULTES_DEFAUT,
           "updated_at": _maintenant(), "updated_by": _auteur(user)}
    await db.stars_parametres.update_one({"id": doc["id"]}, {"$set": doc}, upsert=True)
    return doc


# --------------------------------------------------------------------------- départements retirés

class DepartementMasque(BaseModel):
    ville: Optional[str] = None
    nom: str


@router.get("/departements-masques")
async def lister_masques(ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    return sorted(await departements_masques(_ville(user, ville)), key=str.lower)


@router.post("/departements-masques")
async def masquer(data: DepartementMasque, user: dict = Depends(get_current_user)):
    v = _ville(user, data.ville)
    nom = (data.nom or "").strip()[:80]
    if not nom:
        raise HTTPException(status_code=400, detail="Département manquant.")
    await db.stars_departements_masques.update_one(
        {"id": f"{v}|{nom}"}, {"$set": {"id": f"{v}|{nom}", "ville": v, "nom": nom, "le": _maintenant(), "par": _auteur(user)}}, upsert=True)
    return {"ok": True}


@router.delete("/departements-masques")
async def retablir(nom: str, ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    await db.stars_departements_masques.delete_one({"id": f"{v}|{nom.strip()}"})
    return {"ok": True}


class Renommage(BaseModel):
    ville: Optional[str] = None
    ancien: str
    nouveau: str


@router.post("/departements/renommer")
async def renommer_departement(data: Renommage, user: dict = Depends(get_current_user)):
    """
    Renomme un département pour une ville : fiches des STARS, planning de service, réglages, agenda
    et plannings d'événement de cette ville. L'ancien nom est retiré de la liste de la ville.
    Chaque renommage est noté (collection « stars_renommages ») avec la liste des fiches modifiées.
    """
    v = _ville(user, data.ville)
    ancien, nouveau = (data.ancien or "").strip(), " ".join((data.nouveau or "").split())[:80]
    if not ancien or not nouveau:
        raise HTTPException(status_code=400, detail="Indiquez le nouveau nom du département.")
    if ancien == nouveau:
        return {"ok": True, "stars": 0}
    trace = {"stars": [], "services": [], "agendas": 0, "reponses": 0}

    for s in await db.stars.find({"ville": v}, {"_id": 0, "id": 1, "departements": 1}).to_list(None):
        depts = s.get("departements") or []
        if ancien in depts:
            neuf = list(dict.fromkeys(nouveau if d == ancien else d for d in depts))
            await db.stars.update_one({"id": s["id"]}, {"$set": {"departements": neuf}})
            trace["stars"].append(s["id"])

    for svc in await db.stars_services.find({"ville": v, "departement": ancien}, {"_id": 0}).to_list(None):
        nid = f"{v}|{nouveau}|{svc['date']}"
        cible = await db.stars_services.find_one({"id": nid}, {"_id": 0})
        creneaux = ((cible or {}).get("creneaux") or []) + (svc.get("creneaux") or [])
        await db.stars_services.update_one({"id": nid}, {"$set": {**svc, "id": nid, "departement": nouveau, "creneaux": creneaux,
                                                                   "updated_at": _maintenant()}}, upsert=True)
        await db.stars_services.delete_one({"id": svc["id"]})
        trace["services"].append(svc["id"])

    par = await db.stars_parametres.find_one({"id": f"{v}|{ancien}"}, {"_id": 0})
    if par and not await db.stars_parametres.find_one({"id": f"{v}|{nouveau}"}):
        await db.stars_parametres.update_one({"id": f"{v}|{nouveau}"}, {"$set": {**par, "id": f"{v}|{nouveau}", "departement": nouveau}}, upsert=True)
        await db.stars_parametres.delete_one({"id": par["id"]})

    for a in await db.star_agendas.find({"ville": v, "departement": ancien}, {"_id": 0, "id": 1}).to_list(None):
        await db.star_agendas.update_one({"id": a["id"]}, {"$set": {"departement": nouveau}})
        trace["agendas"] += 1

    for c in await db.stars_collectes.find({"ville": v}, {"_id": 0, "id": 1, "departements": 1}).to_list(None):
        if ancien in (c.get("departements") or []):
            await db.stars_collectes.update_one({"id": c["id"]}, {"$set": {"departements": list(dict.fromkeys(
                nouveau if d == ancien else d for d in c["departements"]))}})
        for r in await db.stars_collecte_reponses.find({"collecte_id": c["id"], "departement": ancien}, {"_id": 0, "id": 1}).to_list(None):
            await db.stars_collecte_reponses.update_one({"id": r["id"]}, {"$set": {"departement": nouveau}})
            trace["reponses"] += 1

    # La liste de la ville : l'ancien nom disparaît, le nouveau apparaît
    await db.stars_departements_masques.update_one(
        {"id": f"{v}|{ancien}"}, {"$set": {"id": f"{v}|{ancien}", "ville": v, "nom": ancien, "le": _maintenant(), "par": _auteur(user)}}, upsert=True)
    await db.stars_departements_masques.delete_one({"id": f"{v}|{nouveau}"})
    if nouveau not in DEPARTEMENTS_BASE and not await db.stars_departements_custom.find_one({"nom": nouveau}):
        await db.stars_departements_custom.insert_one({"nom": nouveau, "created_at": _maintenant(), "created_by": _auteur(user)})

    await db.stars_renommages.insert_one({"id": uuid.uuid4().hex, "ville": v, "ancien": ancien, "nouveau": nouveau,
                                          "le": _maintenant(), "par": _auteur(user), **trace})
    return {"ok": True, "stars": len(trace["stars"]), "services": len(trace["services"])}


# --------------------------------------------------------------------------- planning de service

class Creneau(BaseModel):
    culte: str = ""
    poste: str = ""
    star_ids: List[str] = Field(default_factory=list)
    note: str = ""
    source: str = ""  # créneau rempli par un lien de planning (identifiant du planning)


class Service(BaseModel):
    ville: Optional[str] = None
    departement: str
    date: str
    creneaux: List[Creneau] = Field(default_factory=list)


@router.get("/services")
async def lister_services(debut: str, fin: str, ville: Optional[str] = None, departement: Optional[str] = None,
                          user: dict = Depends(get_current_user)):
    """Services d'une période (tous départements : nécessaire pour signaler les conflits)."""
    v = _ville(user, ville)
    q = {"ville": v, "date": {"$gte": _date(debut), "$lte": _date(fin)}}
    if departement:
        q["departement"] = departement
    return await db.stars_services.find(q, {"_id": 0}).sort("date", 1).to_list(None)


@router.put("/services")
async def enregistrer_service(data: Service, user: dict = Depends(get_current_user)):
    v = _ville(user, data.ville)
    d = _date(data.date)
    sid = f"{v}|{data.departement}|{d}"
    creneaux = [c.model_dump() for c in data.creneaux if c.poste.strip() or c.star_ids]
    if not creneaux:
        await db.stars_services.delete_one({"id": sid})
        return {"id": sid, "supprime": True}
    for c in creneaux:
        c["poste"] = c["poste"].strip()[:80]
        c["culte"] = c["culte"].strip()[:60]
        c["star_ids"] = list(dict.fromkeys(c["star_ids"]))
    doc = {"id": sid, "ville": v, "departement": data.departement, "date": d, "creneaux": creneaux,
           "updated_at": _maintenant(), "updated_by": _auteur(user)}
    await db.stars_services.update_one({"id": sid}, {"$set": doc}, upsert=True)
    return doc


@router.delete("/services")
async def supprimer_service(departement: str, date: str, ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    await db.stars_services.delete_one({"id": f"{v}|{departement}|{_date(date)}"})
    return {"ok": True}


# --------------------------------------------------------------------------- agenda annuel

class Activite(BaseModel):
    id: Optional[str] = None
    ville: Optional[str] = None
    departement: str
    titre: str
    date: str
    heure: str = ""
    lieu: str = ""
    description: str = ""
    statut: str = "planifie"


def _activite_sortie(d: dict) -> dict:
    return {k: d.get(k, "") for k in ("id", "ville", "departement", "titre", "date", "heure", "lieu", "description")} | {
        "statut": d.get("statut") if d.get("statut") in STATUTS else "planifie"}


def _rdv_sortie(d: dict) -> dict:
    return {"id": d.get("id"), "ville": d.get("ville"), "departement": d.get("departement"),
            "titre": d.get("titre") or ("Temps de prière" if d.get("type") == "temps_priere_config" else "Rendez-vous"),
            "jour": d.get("jour") or "mardi", "heure": d.get("heure") or "", "frequence": d.get("frequence") or "hebdomadaire",
            "lieu": d.get("lieu") or ""}


@router.get("/agenda")
async def agenda(annee: int, ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    docs = await db.star_agendas.find({"ville": v}, {"_id": 0}).to_list(None)
    activites = [_activite_sortie(d) for d in docs
                 if d.get("type", "activite") == "activite" and str(d.get("date", "")).startswith(str(annee))]
    rendez_vous = [_rdv_sortie(d) for d in docs if d.get("type") in ("temps_priere_config", "rdv_regulier")]
    activites.sort(key=lambda a: (a["date"], a["heure"]))
    return {"ville": v, "annee": annee, "activites": activites, "rendez_vous": rendez_vous}


@router.post("/agenda")
async def enregistrer_activite(data: Activite, user: dict = Depends(get_current_user)):
    v = _ville(user, data.ville)
    if not data.titre.strip():
        raise HTTPException(status_code=400, detail="Donnez un titre à l'activité.")
    d = _date(data.date)
    if data.statut not in STATUTS:
        raise HTTPException(status_code=400, detail="Statut inconnu.")
    aid = data.id or str(uuid.uuid4())
    if data.id:
        existant = await db.star_agendas.find_one({"id": aid}, {"_id": 0, "ville": 1})
        if not existant or existant.get("ville") != v:
            raise HTTPException(status_code=404, detail="Activité introuvable.")
    doc = {"id": aid, "type": "activite", "ville": v, "departement": data.departement, "titre": data.titre.strip()[:140],
           "date": d, "heure": data.heure[:5], "lieu": data.lieu.strip()[:120], "description": data.description.strip()[:2000],
           "statut": data.statut, "annee": int(d[:4]), "semestre": "1" if int(d[5:7]) <= 6 else "2",
           "updated_at": _maintenant(), "updated_by": _auteur(user)}
    if not data.id:
        doc["created_at"] = doc["updated_at"]
    await db.star_agendas.update_one({"id": aid}, {"$set": doc}, upsert=True)
    return _activite_sortie(doc)


class Statut(BaseModel):
    statut: str


@router.put("/agenda/{activite_id}/statut")
async def changer_statut(activite_id: str, data: Statut, ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    if data.statut not in STATUTS:
        raise HTTPException(status_code=400, detail="Statut inconnu.")
    r = await db.star_agendas.update_one({"id": activite_id, "ville": v},
                                         {"$set": {"statut": data.statut, "updated_at": _maintenant(), "updated_by": _auteur(user)}})
    if not r.matched_count:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    return {"ok": True}


@router.delete("/agenda/{activite_id}")
async def supprimer_activite(activite_id: str, ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    await db.star_agendas.delete_one({"id": activite_id, "ville": v})
    return {"ok": True}


class RendezVous(BaseModel):
    id: Optional[str] = None
    ville: Optional[str] = None
    departement: str
    titre: str = "Temps de prière"
    jour: str = "mardi"
    heure: str = ""
    frequence: str = "hebdomadaire"
    lieu: str = ""


@router.post("/rendez-vous")
async def enregistrer_rdv(data: RendezVous, user: dict = Depends(get_current_user)):
    v = _ville(user, data.ville)
    if data.jour not in JOURS or data.frequence not in FREQUENCES:
        raise HTTPException(status_code=400, detail="Jour ou fréquence invalide.")
    rid = data.id or str(uuid.uuid4())
    existant = await db.star_agendas.find_one({"id": rid}, {"_id": 0, "type": 1, "ville": 1}) if data.id else None
    if data.id and (not existant or existant.get("ville") != v):
        raise HTTPException(status_code=404, detail="Rendez-vous introuvable.")
    doc = {"id": rid, "type": (existant or {}).get("type") or "rdv_regulier", "ville": v, "departement": data.departement,
           "titre": data.titre.strip()[:100] or "Rendez-vous", "jour": data.jour, "heure": data.heure[:5],
           "frequence": data.frequence, "isRecurrent": True, "lieu": data.lieu.strip()[:120],
           "updated_at": _maintenant(), "updated_by": _auteur(user)}
    await db.star_agendas.update_one({"id": rid}, {"$set": doc}, upsert=True)
    return _rdv_sortie(doc)


@router.delete("/rendez-vous/{rdv_id}")
async def supprimer_rdv(rdv_id: str, ville: Optional[str] = None, user: dict = Depends(get_current_user)):
    v = _ville(user, ville)
    await db.star_agendas.delete_one({"id": rdv_id, "ville": v, "type": {"$in": ["temps_priere_config", "rdv_regulier"]}})
    return {"ok": True}
