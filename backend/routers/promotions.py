"""Promotions (bergeries mensuelles) — présentées comme le Discipolat.

Une promotion = un mois d'arrivée (visitors.assigned_month = AAAA-MM), toutes années confondues,
par ville. Chaque personne a un niveau de discipolat : statut manuel > moyenne des KPI mensuels.

Pas de contrôle d'accès pour l'instant (décision produit : les accès seront définis plus tard),
comme les pages de bergerie publiques de l'ancienne version.
"""
import urllib.parse
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from utils.database import db
from utils.helpers import get_discipolat_level

router = APIRouter()

MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août",
        "Septembre", "Octobre", "Novembre", "Décembre"]
LEVELS = ["Confirmé", "Intermédiaire", "Débutant", "Non classé"]
ACTIVE = {"deleted": {"$ne": True}, "tracking_stopped": {"$ne": True}}


def canonical_level(level: Optional[str]) -> str:
    n = (level or "").lower()
    for a, b in (("é", "e"), ("è", "e")):
        n = n.replace(a, b)
    if "confirm" in n:
        return "Confirmé"
    if "interm" in n:
        return "Intermédiaire"
    if "debut" in n:
        return "Débutant"
    return "Non classé"


async def visitor_levels(visitor_ids: list) -> dict:
    """{visitor_id: (score_moyen, nb_mois)} à partir de kpi_discipolat."""
    out = {}
    if not visitor_ids:
        return out
    async for k in db.kpi_discipolat.find({"visitor_id": {"$in": visitor_ids}}, {"_id": 0, "visitor_id": 1, "score": 1}):
        out.setdefault(k["visitor_id"], []).append(k.get("score") or 0)
    return {vid: (round(sum(s) / len(s), 1), len(s)) for vid, s in out.items()}


def effective_level(v: dict, kpi: Optional[tuple]) -> tuple:
    if v.get("manual_discipolat_status"):
        return canonical_level(v["manual_discipolat_status"]), True
    if kpi:
        return get_discipolat_level(kpi[0]), False
    return canonical_level(v.get("discipolat_level")), False


def month_num(mois: str) -> str:
    if mois.isdigit() and 1 <= int(mois) <= 12:
        return f"{int(mois):02d}"
    if len(mois) == 7 and mois[4] == "-":
        return mois[5:]
    raise HTTPException(status_code=400, detail="Mois invalide (attendu 01 à 12)")


@router.get("/promotions/{ville}")
async def list_promotions(ville: str):
    """Les 12 promotions d'une ville avec leurs effectifs et la répartition des niveaux."""
    ville = urllib.parse.unquote(ville)
    visitors = await db.visitors.find(
        {"city": ville, **ACTIVE},
        {"_id": 0, "id": 1, "assigned_month": 1, "visit_date": 1, "manual_discipolat_status": 1, "discipolat_level": 1},
    ).to_list(20000)
    kpis = await visitor_levels([v["id"] for v in visitors])

    bergers = {}
    async for u in db.users.find({"city": ville, "role": {"$in": ["referent", "berger", "responsable_promo", "promotions"]}},
                                 {"_id": 0, "username": 1, "assigned_month": 1, "promo_name": 1}):
        months = u.get("assigned_month") or []
        for m in (months if isinstance(months, list) else [months]):
            if m and len(m) >= 7:
                bergers.setdefault(m[5:7], []).append(u.get("username"))

    promos = {f"{i + 1:02d}": {"mois": f"{i + 1:02d}", "nom": f"Promo {MOIS[i]}", "effectif": 0,
                               "niveaux": {l: 0 for l in LEVELS}, "annees": {}, "derniere_arrivee": None}
              for i in range(12)}
    for v in visitors:
        am = v.get("assigned_month") or (v.get("visit_date") or "")[:7]
        if len(am) < 7:
            continue
        p = promos.get(am[5:7])
        if not p:
            continue
        lvl, _ = effective_level(v, kpis.get(v["id"]))
        p["effectif"] += 1
        p["niveaux"][lvl] += 1
        p["annees"][am[:4]] = p["annees"].get(am[:4], 0) + 1
        vd = v.get("visit_date")
        if vd and (not p["derniere_arrivee"] or vd > p["derniere_arrivee"]):
            p["derniere_arrivee"] = vd
    for num, p in promos.items():
        p["bergers"] = sorted(set(bergers.get(num, [])))
    return {"ville": ville, "promotions": list(promos.values())}


@router.get("/promotions/{ville}/{mois}/membres")
async def list_promotion_membres(ville: str, mois: str):
    ville = urllib.parse.unquote(ville)
    num = month_num(mois)
    visitors = await db.visitors.find(
        {"city": ville, "assigned_month": {"$regex": f"-{num}$"}, **ACTIVE},
        {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "phone": 1, "types": 1, "visit_date": 1,
         "assigned_month": 1, "arrival_channel": 1, "manual_discipolat_status": 1, "discipolat_level": 1},
    ).to_list(5000)
    kpis = await visitor_levels([v["id"] for v in visitors])
    membres = []
    for v in visitors:
        k = kpis.get(v["id"])
        lvl, manual = effective_level(v, k)
        membres.append({**{key: v.get(key) for key in ("id", "firstname", "lastname", "phone", "types", "visit_date",
                                                        "assigned_month", "arrival_channel")},
                        "level": lvl, "manual": manual, "score": k[0] if k else 0, "kpi_mois": k[1] if k else 0})
    membres.sort(key=lambda m: ((m.get("firstname") or "").lower(), (m.get("lastname") or "").lower()))
    return {"ville": ville, "mois": num, "nom": f"Promo {MOIS[int(num) - 1]}", "membres": membres}


@router.get("/promotions/personne/{visitor_id}")
async def get_promotion_personne(visitor_id: str):
    v = await db.visitors.find_one(
        {"id": visitor_id, "deleted": {"$ne": True}},
        {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "phone": 1, "email": 1, "address": 1, "city": 1,
         "types": 1, "visit_date": 1, "assigned_month": 1, "arrival_channel": 1, "age_range": 1,
         "manual_discipolat_status": 1, "discipolat_level": 1, "is_ancien": 1},
    )
    if not v:
        raise HTTPException(status_code=404, detail="Personne introuvable")
    k = (await visitor_levels([visitor_id])).get(visitor_id)
    lvl, manual = effective_level(v, k)
    return {**v, "level": lvl, "manual": manual, "score": k[0] if k else 0}


class ManualStatus(BaseModel):
    manual_status: Optional[str] = None
    manual_commentaire: str = ""


@router.post("/promotions/personne/{visitor_id}/manual-status")
async def set_promotion_manual_status(visitor_id: str, data: ManualStatus):
    """Statut de discipolat attribué à la main (prévaut sur le calcul des KPI). Vide = retour au calcul."""
    if data.manual_status and data.manual_status not in LEVELS:
        raise HTTPException(status_code=400, detail="Statut invalide")
    res = await db.visitors.update_one({"id": visitor_id}, {"$set": {
        "manual_discipolat_status": data.manual_status or None,
        "manual_discipolat_commentaire": data.manual_commentaire,
        "manual_status_updated_at": datetime.now(timezone.utc).isoformat(),
    }})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Personne introuvable")
    return {"message": "Statut enregistré"}
