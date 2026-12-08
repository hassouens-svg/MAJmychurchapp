"""Données du tableau de bord Pasteur / Super Admin / Bergers d'église.

Un seul appel renvoie, pour une ville (ou toutes), les données de chaque module déjà
dépouillées des informations personnelles (aucun nom, téléphone, email, adresse) :
les agrégations sont faites côté navigateur (src/lib/dashboard), ce qui permettra de
brancher la même logique sur Supabase.

Accès : non restreint pour l'instant (les accès seront définis plus tard). Un compte
« responsable_eglise » connecté est automatiquement limité à sa ville.
"""
import urllib.parse
from typing import Optional

import jwt
from fastapi import Depends, APIRouter, Header

from utils.auth import SECRET_KEY, ALGORITHM, require_account
from utils.database import db
from utils.helpers import get_discipolat_level
from utils.static_data import STATIC_BERGERIES_DISCIPLES
from routers.promotions import canonical_level

router = APIRouter()

MOIS_NUM = {'janvier': '01', 'fevrier': '02', 'février': '02', 'mars': '03', 'avril': '04', 'mai': '05',
            'juin': '06', 'juillet': '07', 'aout': '08', 'août': '08', 'septembre': '09', 'octobre': '10',
            'novembre': '11', 'decembre': '12', 'décembre': '12'}


async def _optional_user(authorization: Optional[str]) -> Optional[dict]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    try:
        payload = jwt.decode(authorization[7:], SECRET_KEY, algorithms=[ALGORITHM])
    except Exception:
        return None
    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0, "password": 0, "plain_password": 0})
    if user:
        user["role"] = payload.get("role", user.get("role"))
        user["city"] = payload.get("city", user.get("city"))
    return user


def _avg_levels(docs, key):
    scores = {}
    for d in docs:
        scores.setdefault(d.get(key), []).append(d.get("score") or 0)
    return {k: get_discipolat_level(sum(v) / len(v)) for k, v in scores.items() if v}


def _promo_month(p: dict) -> Optional[str]:
    for text in (p.get("month_name"), p.get("nom"), p.get("id")):
        t = (text or "").lower()
        for name, num in MOIS_NUM.items():
            if name in t:
                return num
    return None


_COLLECTIONS_TABLEAU = (
    "cities", "users", "visitors", "kpi_discipolat", "culte_stats", "familles_disciple", "deleted_bergeries_disciples",
    "bergeries_disciples", "membres_disciples", "kpi_membres_bergerie", "bergeries", "presences_culte",
    "objectifs_presence", "secteurs", "familles_impact", "fi_membres", "membres_fi", "fi_pilotes", "fi_presences",
    "presences_fi", "evangelisation_v2", "mpi_stats_prieres", "stars",
)


@router.get("/dashboard/data")
async def dashboard_data(ville: Optional[str] = None,
                         user: dict = Depends(require_account("super_admin", "pasteur", "responsable_eglise"))):
    forced = False
    if user and user.get("role") == "responsable_eglise" and user.get("city"):
        ville, forced = user["city"], True
    ville = urllib.parse.unquote(ville) if ville and ville != "all" else None

    def vq(field="ville"):
        return {field: ville} if ville else {}

    # Toutes les lectures du tableau de bord partent en même temps au lieu de l'une après l'autre
    if hasattr(db, "precharger"):
        await db.precharger(*_COLLECTIONS_TABLEAU)

    villes = sorted({c.get("name") for c in await db.cities.find({}, {"_id": 0, "name": 1}).to_list(200) if c.get("name")})

    # --- Accueil -------------------------------------------------------------------------------
    raw_visitors = await db.visitors.find(
        {**vq("city"), "deleted": {"$ne": True}},
        {"_id": 0, "id": 1, "city": 1, "types": 1, "arrival_channel": 1, "age_range": 1, "visit_date": 1,
         "assigned_month": 1, "tracking_stopped": 1, "is_ancien": 1, "manual_discipolat_status": 1, "discipolat_level": 1},
    ).to_list(50000)
    v_ids = [v["id"] for v in raw_visitors]
    v_kpi = _avg_levels(await db.kpi_discipolat.find({"visitor_id": {"$in": v_ids}}, {"_id": 0, "visitor_id": 1, "score": 1}).to_list(200000), "visitor_id")
    visitors, visitor_level = [], {}
    for v in raw_visitors:
        lvl = canonical_level(v.get("manual_discipolat_status")) if v.get("manual_discipolat_status") else (
            v_kpi.get(v["id"]) or canonical_level(v.get("discipolat_level")))
        visitor_level[v["id"]] = lvl
        visitors.append({
            "ville": v.get("city"), "types": v.get("types") or [], "canal": v.get("arrival_channel") or "",
            "age": v.get("age_range") or "", "date": (v.get("visit_date") or "")[:10],
            "promo": v.get("assigned_month") or (v.get("visit_date") or "")[:7],
            "actif": not v.get("tracking_stopped"), "ancien": bool(v.get("is_ancien")), "niveau": lvl,
        })

    cultes = [{
        "ville": c.get("ville") or c.get("city"), "date": (c.get("date") or "")[:10], "type": c.get("type_culte") or "Culte",
        "fideles": c.get("nombre_fideles") or 0, "adultes": c.get("nombre_adultes") or 0,
        "enfants": c.get("nombre_enfants") or 0, "stars": c.get("nombre_stars") or 0,
    } for c in await db.culte_stats.find({**vq()} if ville else {}, {"_id": 0}).to_list(20000)]

    # --- Discipolat ----------------------------------------------------------------------------
    familles = await db.familles_disciple.find(vq(), {"_id": 0, "id": 1, "nom": 1, "responsable": 1, "ville": 1}).to_list(500)
    fam_by_id = {f["id"]: f for f in familles}
    deleted = {d.get("bergerie_id") for d in await db.deleted_bergeries_disciples.find({}, {"_id": 0}).to_list(2000)}
    groupes_db = await db.bergeries_disciples.find({}, {"_id": 0, "id": 1, "nom": 1, "famille_disciple_id": 1, "ville": 1}).to_list(2000)
    known = {g["id"] for g in groupes_db}
    groupes_src = groupes_db + [s for s in STATIC_BERGERIES_DISCIPLES if s["id"] not in known and s["id"] not in deleted]
    groupes_src = [g for g in groupes_src if g.get("famille_disciple_id") in fam_by_id]

    membres = await db.membres_disciples.find(
        {"bergerie_id": {"$in": [g["id"] for g in groupes_src]}},
        {"_id": 0, "id": 1, "bergerie_id": 1, "manual_discipolat_status": 1, "discipolat_level": 1},
    ).to_list(50000)
    m_kpi = _avg_levels(await db.kpi_membres_bergerie.find({"membre_id": {"$in": [m["id"] for m in membres]}}, {"_id": 0, "membre_id": 1, "score": 1}).to_list(200000), "membre_id")

    def empty():
        return {"Confirmé": 0, "Intermédiaire": 0, "Débutant": 0, "Non classé": 0}

    groupes = {}
    for g in groupes_src:
        fam = fam_by_id[g["famille_disciple_id"]]
        groupes[g["id"]] = {"id": g["id"], "nom": g.get("nom"), "famille_id": fam["id"], "ville": fam.get("ville"),
                            "type": "groupe", "effectif": 0, "niveaux": empty()}
    for m in membres:
        g = groupes.get(m["bergerie_id"])
        if not g:
            continue
        lvl = canonical_level(m.get("manual_discipolat_status")) if m.get("manual_discipolat_status") else (
            m_kpi.get(m["id"]) or canonical_level(m.get("discipolat_level")))
        g["effectif"] += 1
        g["niveaux"][lvl] += 1

    promos = await db.bergeries.find({"famille_disciple_id": {"$in": list(fam_by_id)}}, {"_id": 0}).to_list(500)
    for p in promos:
        fam = fam_by_id[p["famille_disciple_id"]]
        num = _promo_month(p)
        g = {"id": p["id"], "nom": p.get("nom"), "famille_id": fam["id"], "ville": fam.get("ville"),
             "type": "promotion", "mois": num, "effectif": 0, "niveaux": empty()}
        if num:
            for v in raw_visitors:
                if v.get("city") == fam.get("ville") and not v.get("tracking_stopped") and (v.get("assigned_month") or "").endswith(f"-{num}"):
                    g["effectif"] += 1
                    g["niveaux"][visitor_level[v["id"]]] += 1
        groupes[p["id"]] = g

    presences = [{
        "groupe_id": p.get("groupe_id"), "famille_id": p.get("famille_id") or (groupes.get(p.get("groupe_id")) or {}).get("famille_id"),
        "ville": p.get("ville"), "date": (p.get("date") or "")[:10], "presents": len(p.get("present_member_ids") or []),
    } for p in await db.presences_culte.find(vq(), {"_id": 0}).to_list(50000)]
    objectifs = [{
        "groupe_id": o.get("groupe_id"), "famille_id": o.get("famille_id"), "date": o.get("date"), "objectif": o.get("objectif") or 0,
    } for o in await db.objectifs_presence.find(vq(), {"_id": 0}).to_list(10000)]

    # --- Familles d'Impact ---------------------------------------------------------------------
    secteurs = await db.secteurs.find(vq(), {"_id": 0, "id": 1, "nom": 1, "ville": 1}).to_list(500)
    fis = await db.familles_impact.find(vq(), {"_id": 0, "id": 1, "nom": 1, "secteur_id": 1, "ville": 1, "pilote_ids": 1}).to_list(2000)
    fi_ids = [f["id"] for f in fis]
    count_by = {}
    for coll in ("membres_fi", "fi_membres"):
        async for m in db[coll].find({"fi_id": {"$in": fi_ids}}, {"_id": 0, "fi_id": 1}):
            count_by[m["fi_id"]] = count_by.get(m["fi_id"], 0) + 1
    pilotes_by = {}
    async for p in db.fi_pilotes.find({"fi_id": {"$in": fi_ids}}, {"_id": 0, "fi_id": 1}):
        pilotes_by[p["fi_id"]] = pilotes_by.get(p["fi_id"], 0) + 1
    reunions = {}
    async for p in db.fi_presences.find({"fi_id": {"$in": fi_ids}}, {"_id": 0, "fi_id": 1, "date": 1, "presents": 1, "nombre_presents": 1}):
        k = (p["fi_id"], (p.get("date") or "")[:10])
        reunions[k] = reunions.get(k, 0) + (p.get("nombre_presents") or len(p.get("presents") or []))
    old_members = {m["id"]: m["fi_id"] for m in await db.membres_fi.find({"fi_id": {"$in": fi_ids}}, {"_id": 0, "id": 1, "fi_id": 1}).to_list(50000)}
    if old_members:
        async for p in db.presences_fi.find({"membre_fi_id": {"$in": list(old_members)}, "present": True}, {"_id": 0, "membre_fi_id": 1, "date": 1}):
            k = (old_members[p["membre_fi_id"]], (p.get("date") or "")[:10])
            reunions[k] = reunions.get(k, 0) + 1
    fi = {
        "secteurs": secteurs,
        "familles": [{"id": f["id"], "nom": f.get("nom"), "secteur_id": f.get("secteur_id"), "ville": f.get("ville"),
                      "membres": count_by.get(f["id"], 0), "pilotes": pilotes_by.get(f["id"]) or len(f.get("pilote_ids") or [])} for f in fis],
        "reunions": [{"fi_id": k[0], "date": k[1], "presents": n} for k, n in reunions.items() if k[1]],
    }

    # --- Évangélisation, MPI, Stars ------------------------------------------------------------
    evangelisation = [{
        "ville": e.get("ville"), "date": (e.get("date_evangelisation") or "")[:10],
        "type": "Église" if e.get("type_evangelisation") == "eglise" else ("Famille d'Impact" if e.get("famille_impact_nom") else "Groupe / Bergerie"),
        "groupe": e.get("bergerie_nom") or e.get("famille_impact_nom") or "Église",
        "gagneurs": e.get("nombre_gagneurs_ames") or 0, "evangelises": e.get("nombre_personnes_evangelisees") or 0,
        "naissances": e.get("nombre_nouvelles_naissances") or 0,
    } for e in await db.evangelisation_v2.find(vq(), {"_id": 0}).to_list(20000)]

    mpi = [{
        "ville": s.get("ville"), "annee": s.get("annee"), "mois": s.get("mois"),
        "tour": s.get("tour_heures") or 0, "chaine": s.get("chaine_heures") or 0,
        "tour_ok": bool(s.get("creneaux_tour_ok")), "chaine_ok": bool(s.get("creneaux_chaine_ok")),
    } for s in await db.mpi_stats_prieres.find(vq(), {"_id": 0}).to_list(2000)]

    stars = [{
        "ville": s.get("ville"), "actif": (s.get("statut") or "actif") == "actif",
        "departements": s.get("departements") or [], "mois_naissance": s.get("mois_naissance"),
    } for s in await db.stars.find(vq(), {"_id": 0, "ville": 1, "statut": 1, "departements": 1, "mois_naissance": 1}).to_list(20000)]

    return {
        "ville": ville, "ville_imposee": forced, "villes": villes,
        "accueil": {"visiteurs": visitors, "cultes": cultes},
        "discipolat": {"familles": familles, "groupes": list(groupes.values()), "presences": presences, "objectifs": objectifs},
        "fi": fi, "evangelisation": evangelisation, "mpi": mpi, "stars": stars,
    }
