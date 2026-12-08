"""Super admin data tools: full JSON export + promo month repair"""
import asyncio
import json
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse, Response
from utils.storage import get_object, put_object
from utils.project_export import sources_available, build_code_zip, build_docs, read_readme_from_zip, SNAPSHOT_PATH
from utils.database import db
from utils.auth import get_current_user, require_account
from utils.static_data import STATIC_BERGERIES_DISCIPLES

logger = logging.getLogger(__name__)
router = APIRouter()

EVENTS_COLLECTIONS = [
    "campagnes_communication", "church_events", "commentaires_projet", "contact_groups",
    "contact_groups_sms", "contact_groups_whatsapp", "depenses_projet", "event_rsvps",
    "fichiers_projet", "jalons", "planning_activites", "poles", "projets", "rsvp", "taches",
]
MONTHS = {"01": "Janvier", "02": "Février", "03": "Mars", "04": "Avril", "05": "Mai", "06": "Juin",
          "07": "Juillet", "08": "Août", "09": "Septembre", "10": "Octobre", "11": "Novembre", "12": "Décembre"}


def _promo_month(bergerie: dict):
    name = bergerie.get("month_name") or ""
    if not name:
        nom = (bergerie.get("nom") or "").lower()
        name = next((m for m in MONTHS.values() if m.lower() in nom), "")
    return next((num for num, m in MONTHS.items() if m == name), None)


async def _all(coll: str, query: dict) -> list:
    return await db[coll].find(query, {"_id": 0}).to_list(None)


async def build_city_report(ville: str) -> dict:
    """Everything about one city, organised by famille de disciple / promo / bergerie / FI."""
    visitors = await _all("visitors", {"city": ville})
    familles = await _all("familles_disciple", {"ville": ville})
    promos = await _all("bergeries", {"ville": ville})
    bergeries_d = await _all("bergeries_disciples", {"ville": ville})
    deleted_ids = {d["bergerie_id"] for d in await _all("deleted_bergeries_disciples", {})}
    known = {b["id"] for b in bergeries_d}
    bergeries_d += [dict(b) for b in STATIC_BERGERIES_DISCIPLES
                    if b.get("ville", ville) == ville and b["id"] not in known and b["id"] not in deleted_ids]
    fam_by_id = {f["id"]: f for f in familles}
    promo_by_month = {}
    for p in promos:
        m = _promo_month(p)
        if m:
            promo_by_month[m] = p

    personnes = []
    for v in visitors:
        m = (v.get("assigned_month") or "")[5:7]
        promo = promo_by_month.get(m)
        fam = fam_by_id.get(promo.get("famille_disciple_id")) if promo else None
        personnes.append({
            **v,
            "promo_mois": MONTHS.get(m, v.get("assigned_month")),
            "promo_bergerie": promo.get("nom") if promo else (f"Bergerie {MONTHS[m]}" if m in MONTHS else None),
            "famille_disciple": fam.get("nom") if fam else None,
            "statut_suivi": "supprimé" if v.get("deleted") else ("suivi arrêté" if v.get("tracking_stopped") else "actif"),
        })

    def resume(p):
        return {"id": p.get("id"), "prenom": p.get("firstname"), "nom": p.get("lastname"),
                "telephone": p.get("phone"), "date_visite": p.get("visit_date"), "statut_suivi": p["statut_suivi"]}

    familles_out = []
    for f in familles + [{"id": None, "nom": "Sans famille de disciple"}]:
        f_promos = [p for p in promos if p.get("famille_disciple_id") == f["id"]]
        f_berg = [b for b in bergeries_d if b.get("famille_disciple_id") == f["id"]]
        promos_out = []
        for p in f_promos:
            m = _promo_month(p)
            membres = [resume(x) for x in personnes if m and (x.get("assigned_month") or "")[5:7] == m]
            promos_out.append({**p, "mois": MONTHS.get(m), "nombre_personnes": len(membres), "personnes": membres})
        berg_out = []
        for b in f_berg:
            berg_out.append({**b, "membres": await _all("membres_disciples", {"bergerie_id": b["id"]}),
                             "contacts": await _all("bergerie_contacts", {"bergerie_id": b["id"]})})
        if f["id"] or promos_out or berg_out:
            familles_out.append({**f, "promotions": promos_out, "bergeries_disciples": berg_out})

    promotions_par_mois = []
    for num, name in MONTHS.items():
        membres = [resume(x) for x in personnes if (x.get("assigned_month") or "")[5:7] == num]
        promo = promo_by_month.get(num)
        fam = fam_by_id.get(promo.get("famille_disciple_id")) if promo else None
        promotions_par_mois.append({
            "mois": name, "bergerie": promo.get("nom") if promo else f"Bergerie {name}",
            "famille_disciple": fam.get("nom") if fam else None,
            "nombre_personnes": len(membres),
            "nombre_actives": sum(1 for x in membres if x["statut_suivi"] == "actif"),
            "personnes": membres,
        })

    fis = await _all("familles_impact", {"ville": ville})
    fi_out = []
    for fi in fis:
        membres_a = await _all("membres_fi", {"fi_id": fi["id"]})
        fi_out.append({
            **fi,
            "pilotes": await _all("fi_pilotes", {"fi_id": fi["id"]}),
            "membres": membres_a + await _all("fi_membres", {"fi_id": fi["id"]}),
            "presences": await _all("fi_presences", {"fi_id": fi["id"]}) + await _all("presences_fi", {"membre_fi_id": {"$in": [m["id"] for m in membres_a]}}),
        })

    users = [{k: v for k, v in u.items() if k != "password"} for u in await _all("users", {"city": ville})]
    return {
        "ville": ville,
        "totaux": {
            "personnes": len(personnes),
            "personnes_actives": sum(1 for p in personnes if p["statut_suivi"] == "actif"),
            "familles_disciple": len(familles),
            "promotions": len(promos),
            "bergeries_disciples": len(bergeries_d),
            "familles_impact": len(fis),
            "utilisateurs": len(users),
        },
        "familles_disciple": familles_out,
        "promotions_par_mois": promotions_par_mois,
        "personnes": personnes,
        "familles_impact": fi_out,
        "secteurs": await _all("secteurs", {"ville": ville}),
        "presences_culte": await _all("presences_culte", {"ville": ville}),
        "objectifs_presence": await _all("objectifs_presence", {"ville": ville}),
        "evangelisation": await _all("evangelisation_v2", {"ville": ville}),
        "stars": await _all("stars", {"ville": ville}),
        "utilisateurs": users,
    }


def _require_super_admin(user: dict):
    if user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")


@router.get("/admin/export/full")
async def export_full_database(current_user: dict = Depends(require_account())):
    """Stream every document of every collection as one consolidated JSON file."""
    _require_super_admin(current_user)
    collections = sorted(c for c in await db.list_collection_names() if c not in EVENTS_COLLECTIONS)
    villes = [c["name"] for c in await db.cities.find({}, {"_id": 0, "name": 1}).to_list(None) if c.get("name")]
    counts = {c: await db[c].count_documents({}) for c in collections}
    now = datetime.now(timezone.utc)

    async def generate():
        meta = {
            "exported_at": now.isoformat(),
            "exported_by": current_user.get("username"),
            "total_collections": len(collections),
            "total_documents": sum(counts.values()),
            "counts": counts,
        }
        yield '{"meta": ' + json.dumps(meta, ensure_ascii=False) + ', "par_ville": {'
        for i, ville in enumerate(villes):
            report = await build_city_report(ville)
            yield ("," if i else "") + json.dumps(ville, ensure_ascii=False) + ": " + json.dumps(report, ensure_ascii=False, default=str)
        yield '}, "collections": {'
        for i, name in enumerate(collections):
            yield ("," if i else "") + json.dumps(name) + ": ["
            first = True
            async for doc in db[name].find({}):
                yield ("" if first else ",") + json.dumps(doc, ensure_ascii=False, default=str)
                first = False
            yield "]"
        yield "}}"

    filename = f"export_complet_{now.strftime('%Y-%m-%d_%H%M')}.json"
    return StreamingResponse(generate(), media_type="application/json",
                             headers={"Content-Disposition": f'attachment; filename="{filename}"'})


async def fix_promo_months(ville: str = None, dry_run: bool = False) -> dict:
    """Set assigned_month = month of visit_date for every non-ancien visitor whose promo differs."""
    query = {"is_ancien": {"$ne": True}, "visit_date": {"$regex": r"^\d{4}-\d{2}"}}
    if ville:
        query["city"] = ville
    moved = []
    async for v in db.visitors.find(query, {"_id": 0, "id": 1, "firstname": 1, "lastname": 1, "visit_date": 1, "assigned_month": 1, "city": 1}):
        target = v["visit_date"][:7]
        if v.get("assigned_month") != target:
            moved.append({"id": v.get("id"), "nom": f"{v.get('firstname', '')} {v.get('lastname', '')}".strip(),
                          "ville": v.get("city"), "de": v.get("assigned_month"), "vers": target})
            if not dry_run:
                await db.visitors.update_one({"id": v["id"]}, {"$set": {"assigned_month": target}})
    return {"total_corriges": len(moved), "dry_run": dry_run, "details": moved}


@router.post("/admin/visitors/fix-promos")
async def fix_promos_endpoint(ville: str = None, dry_run: bool = False, current_user: dict = Depends(require_account())):
    _require_super_admin(current_user)
    return await fix_promo_months(ville, dry_run)


async def run_promo_fix_migration_once():
    key = "fix_promo_months_v2"
    if await db.migrations.find_one({"key": key}):
        return
    result = await fix_promo_months()
    await db.migrations.insert_one({"key": key, "corriges": result["total_corriges"], "done_at": datetime.now(timezone.utc).isoformat()})
    logger.info(f"Promo months migration: {result['total_corriges']} visitors moved")


async def purge_events_module_once():
    key = "purge_my_event_church_v1"
    if await db.migrations.find_one({"key": key}):
        return
    deleted = {}
    for c in EVENTS_COLLECTIONS:
        deleted[c] = (await db[c].delete_many({})).deleted_count
    await db.migrations.insert_one({"key": key, "deleted": deleted, "done_at": datetime.now(timezone.utc).isoformat()})
    logger.info(f"My Event Church data purged: {deleted}")


async def _code_zip() -> bytes:
    if sources_available():
        return await asyncio.to_thread(build_code_zip)
    try:
        data, _ = await asyncio.to_thread(get_object, SNAPSHOT_PATH)
        return data
    except Exception:
        raise HTTPException(status_code=404, detail="Code source indisponible sur ce serveur")


@router.get("/admin/export/code")
async def export_source_code(current_user: dict = Depends(require_account())):
    """Download the complete source code (frontend + backend) with documentation as a zip."""
    _require_super_admin(current_user)
    data = await _code_zip()
    filename = f"code_complet_icc_{datetime.now(timezone.utc).strftime('%Y-%m-%d')}.zip"
    return Response(content=data, media_type="application/zip", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.get("/admin/export/documentation")
async def export_documentation(current_user: dict = Depends(require_account())):
    """Download the full functional + technical README of the project."""
    _require_super_admin(current_user)
    if sources_available():
        content = (await asyncio.to_thread(build_docs))["README_COMPLET.md"]
    else:
        content = read_readme_from_zip(await _code_zip())
    filename = f"README_COMPLET_ICC_{datetime.now(timezone.utc).strftime('%Y-%m-%d')}.md"
    return Response(content=content.encode("utf-8"), media_type="text/markdown; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


async def upload_code_snapshot():
    """Keep a copy of the source zip in object storage so it can be downloaded where sources are not deployed."""
    if not sources_available():
        return
    try:
        data = await asyncio.to_thread(build_code_zip)
        await asyncio.to_thread(put_object, SNAPSHOT_PATH, data, "application/zip")
        logger.info(f"Code snapshot uploaded ({len(data)} bytes)")
    except Exception as e:
        logger.error(f"Code snapshot upload failed: {e}")
