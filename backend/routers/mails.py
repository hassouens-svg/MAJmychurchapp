"""
E-mails automatiques, activés et réglés par l'Administrateur (page « E-mails ») :

- recap_accueil     : chaque soir, les nouveaux arrivants enregistrés dans la journée ;
- recap_cultes      : chaque semaine, les chiffres du dernier dimanche, culte par culte ;
- relance_cultes    : chaque semaine, rappel aux villes qui n'ont pas saisi le dernier dimanche ;
- relance_fiches    : chaque semaine, les fiches de nouveaux arrivants incomplètes à compléter ;
- recap_direction   : chaque semaine, la synthèse de l'église (accueil, cultes, évangélisation, STARS).

Chaque destinataire peut être limité à une ville. L'envoi passe par Resend (RESEND_API_KEY, MAIL_FROM).
Le déclenchement est quotidien (tâche planifiée Vercel → GET /api/mails/cron, protégé par CRON_SECRET).
"""
import html
import os
import re
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from utils.auth import require_account
from utils.database import db

router = APIRouter()
ADMIN = require_account("super_admin")
APP_URL = os.environ.get("APP_URL", "https://mychurchapp-puce.vercel.app").rstrip("/")
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

TYPES = {
    "recap_accueil": {"titre": "Récap des nouveaux arrivants", "frequence": "quotidien",
                      "description": "Chaque soir, la liste des personnes accueillies et enregistrées dans la journée (nom, téléphone, canal d'arrivée)."},
    "recap_cultes": {"titre": "Récap des cultes", "frequence": "hebdo",
                     "description": "Les chiffres du dernier dimanche, culte par culte et ville par ville, comparés à la moyenne du mois précédent."},
    "relance_cultes": {"titre": "Relance : statistiques des cultes à saisir", "frequence": "hebdo",
                       "description": "Rappel envoyé seulement aux villes dont les chiffres du dernier dimanche n'ont pas été saisis."},
    "relance_fiches": {"titre": "Relance : fiches des nouveaux arrivants à compléter", "frequence": "hebdo",
                       "description": "Les fiches des 60 derniers jours sans téléphone, adresse, canal d'arrivée ou tranche d'âge."},
    "recap_direction": {"titre": "Récap hebdomadaire de la direction", "frequence": "hebdo",
                        "description": "La synthèse de la semaine : nouveaux arrivants, cultes, évangélisation, nouvelles STARS et Matrice de compétence."},
}


# ---------- configuration ----------

class Destinataire(BaseModel):
    email: str
    ville: Optional[str] = None  # None : toutes les villes


class ConfigType(BaseModel):
    actif: bool = False
    destinataires: List[Destinataire] = []
    jour: int = 0  # jour d'envoi des mails hebdomadaires (0 = lundi)


async def _config() -> dict:
    doc = await db.mail_parametres.find_one({"id": "config"}, {"_id": 0}) or {}
    types = doc.get("types") or {}
    return {t: {"actif": False, "destinataires": [], "jour": 0, **(types.get(t) or {})} for t in TYPES}


def envoi_configure() -> bool:
    return bool(os.environ.get("RESEND_API_KEY") and os.environ.get("MAIL_FROM"))


# ---------- mise en page ----------

def _e(t) -> str:
    return html.escape(str(t if t is not None else ""))


def _gabarit(titre: str, intro: str, corps: str, lien: Optional[str] = None, bouton: str = "Ouvrir MyChurchApp") -> str:
    lien = lien or APP_URL
    return f"""<!doctype html><html><body style="margin:0;background:#f4f5f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f8;padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
<tr><td style="background:#2f3590;padding:20px 24px;color:#ffffff"><div style="font-size:12px;opacity:.75">ICC BFC-Italie · MyChurchApp</div>
<div style="font-size:20px;font-weight:bold;margin-top:4px">{_e(titre)}</div></td></tr>
<tr><td style="padding:22px 24px;font-size:14px;line-height:1.55"><p style="margin:0 0 16px">{intro}</p>{corps}
<p style="margin:24px 0 4px"><a href="{_e(lien)}" style="display:inline-block;background:#2f3590;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">{_e(bouton)}</a></p>
</td></tr><tr><td style="padding:14px 24px;background:#f9fafb;color:#6b7280;font-size:11px">E-mail automatique de MyChurchApp. Pour ne plus le recevoir, demandez à l'administrateur de l'application.</td></tr>
</table></td></tr></table></body></html>"""


def _tableau(entetes, lignes) -> str:
    th = "".join(f'<th align="left" style="padding:8px;border-bottom:2px solid #e5e7eb;font-size:12px;color:#6b7280">{_e(h)}</th>' for h in entetes)
    tr = "".join("<tr>" + "".join(f'<td style="padding:8px;border-bottom:1px solid #f0f0f0">{c}</td>' for c in l) + "</tr>" for l in lignes)
    return f'<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin:8px 0 18px"><tr>{th}</tr>{tr}</table>'


def _h(t) -> str:
    return f'<h3 style="font-size:15px;margin:18px 0 4px;color:#2f3590">{_e(t)}</h3>'


def _date_fr(d) -> str:
    try:
        return datetime.fromisoformat(str(d)[:10]).strftime("%d/%m/%Y")
    except ValueError:
        return str(d or "")


def _dernier_dimanche(auj: date) -> date:
    return auj - timedelta(days=(auj.weekday() + 1) % 7)


# ---------- contenus ----------

def _dans_ville(doc_ville, ville):
    return not ville or doc_ville == ville


async def _nouveaux_depuis(depuis: datetime, ville):
    vis = await db.visitors.find({"deleted": {"$ne": True}}, {"_id": 0}).to_list(None)
    return [v for v in vis if (v.get("created_at") or "") >= depuis.isoformat() and _dans_ville(v.get("city"), ville)]


async def contenu_recap_accueil(ville, maintenant):
    nouveaux = await _nouveaux_depuis(maintenant - timedelta(days=1), ville)
    if not nouveaux:
        return None
    par_ville = defaultdict(list)
    for v in nouveaux:
        par_ville[v.get("city") or "—"].append(v)
    corps = ""
    for vi, gens in sorted(par_ville.items()):
        corps += _h(f"{vi} · {len(gens)} personne(s)")
        corps += _tableau(["Nom", "Téléphone", "Canal", "Venu(e) le"], [
            [f"<b>{_e(v.get('firstname'))} {_e(v.get('lastname'))}</b>", _e(v.get("phone") or "—"), _e(v.get("arrival_channel") or "—"), _date_fr(v.get("visit_date"))]
            for v in gens])
    return (f"Nouveaux arrivants du {maintenant.strftime('%d/%m')} : {len(nouveaux)} personne(s)",
            _gabarit("Nouveaux arrivants du jour", f"<b>{len(nouveaux)}</b> personne(s) ont été accueillies et enregistrées aujourd'hui{f' à {_e(ville)}' if ville else ''}. Pensez à les appeler dans la semaine.",
                     corps, f"{APP_URL}/visitors", "Voir les nouveaux arrivants"))


def _type_culte(t):
    s = (t or "").lower()
    return "EJP" if "ejp" in s else "Culte 1" if "1" in s else "Culte 2" if "2" in s else "Événements spéciaux"


async def _cultes():
    return await db.culte_stats.find({}, {"_id": 0}).to_list(None)


async def _villes(ville=None):
    noms = sorted(c.get("name") for c in await db.cities.find({}, {"_id": 0, "name": 1}).to_list(None) if c.get("name"))
    return [ville] if ville else noms


async def contenu_recap_cultes(ville, maintenant):
    dim = _dernier_dimanche(maintenant.date()).isoformat()
    stats = await _cultes()
    du_jour = [s for s in stats if s.get("date") == dim and _dans_ville(s.get("ville"), ville)]
    villes = await _villes(ville)
    # moyenne du mois précédent par ville (par dimanche saisi)
    mois_prec = (date.fromisoformat(dim).replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    corps, manquantes = "", []
    for vi in villes:
        lignes = [s for s in du_jour if s.get("ville") == vi]
        if not lignes:
            manquantes.append(vi)
            continue
        tot = lambda s: (s.get("nombre_fideles") or 0) + (s.get("nombre_stars") or 0)  # noqa: E731
        anciens = [s for s in stats if s.get("ville") == vi and (s.get("date") or "").startswith(mois_prec)]
        nb_dim = len({s["date"] for s in anciens})
        moy = round(sum(tot(s) for s in anciens) / nb_dim) if nb_dim else None
        total = sum(tot(s) for s in lignes)
        corps += _h(f"{vi} · {total} personnes" + (f" (moyenne du mois précédent : {moy})" if moy is not None else ""))
        corps += _tableau(["Culte", "Adultes", "Enfants", "STARS", "Total"], [
            [_e(_type_culte(s.get("type_culte"))), _e(s.get("nombre_adultes", "—")), _e(s.get("nombre_enfants", "—")), _e(s.get("nombre_stars") or 0), f"<b>{tot(s)}</b>"]
            for s in sorted(lignes, key=lambda s: _type_culte(s.get("type_culte")))])
    if not du_jour and ville:
        return None
    if manquantes:
        corps += f'<p style="color:#b45309">Chiffres non saisis : {_e(", ".join(manquantes))}.</p>'
    return (f"Cultes du dimanche {_date_fr(dim)}",
            _gabarit(f"Cultes du dimanche {_date_fr(dim)}", "Voici la fréquentation du dernier dimanche.", corps or "<p>Aucun chiffre saisi pour ce dimanche.</p>",
                     f"{APP_URL}/culte-stats", "Voir les statistiques"))


async def contenu_relance_cultes(ville, maintenant):
    dim = _dernier_dimanche(maintenant.date()).isoformat()
    saisies = {s.get("ville") for s in await _cultes() if s.get("date") == dim}
    manquantes = [v for v in await _villes(ville) if v not in saisies]
    if not manquantes:
        return None
    return (f"À saisir : chiffres du culte du {_date_fr(dim)}" + (f" ({ville})" if ville else ""),
            _gabarit("Chiffres du culte à saisir", f"Les chiffres du culte du dimanche <b>{_date_fr(dim)}</b> n'ont pas encore été saisis pour : <b>{_e(', '.join(manquantes))}</b>.",
                     "<p>Cela prend une minute : adultes, enfants et STARS pour chaque culte. Merci !</p>", f"{APP_URL}/culte-stats", "Saisir les chiffres"))


_CHAMPS_FICHE = [("phone", "téléphone"), ("address", "adresse"), ("arrival_channel", "canal d'arrivée"), ("age_range", "tranche d'âge")]


async def contenu_relance_fiches(ville, maintenant):
    limite = (maintenant - timedelta(days=60)).date().isoformat()
    vis = await db.visitors.find({"deleted": {"$ne": True}}, {"_id": 0}).to_list(None)
    a_completer = []
    for v in vis:
        if not _dans_ville(v.get("city"), ville) or v.get("tracking_stopped") or (v.get("visit_date") or "") < limite:
            continue
        manque = [l for k, l in _CHAMPS_FICHE if not (v.get(k) or "").strip()]
        if manque:
            a_completer.append((v, manque))
    if not a_completer:
        return None
    a_completer.sort(key=lambda x: (x[0].get("city") or "", x[0].get("visit_date") or ""))
    lignes = [[f"{_e(v.get('firstname'))} {_e(v.get('lastname'))}", _e(v.get("city")), _date_fr(v.get("visit_date")), _e(", ".join(m))] for v, m in a_completer[:80]]
    reste = f"<p>… et {len(a_completer) - 80} autre(s).</p>" if len(a_completer) > 80 else ""
    return (f"{len(a_completer)} fiche(s) de nouveaux arrivants à compléter",
            _gabarit("Fiches à compléter", f"<b>{len(a_completer)}</b> fiche(s) de nouveaux arrivants des 60 derniers jours sont incomplètes. Des fiches complètes permettent un meilleur suivi.",
                     _tableau(["Nom", "Ville", "Venu(e) le", "Manque"], lignes) + reste, f"{APP_URL}/visitors", "Compléter les fiches"))


async def contenu_recap_direction(ville, maintenant):
    debut = maintenant - timedelta(days=7)
    nouveaux = await _nouveaux_depuis(debut, ville)
    dim = _dernier_dimanche(maintenant.date()).isoformat()
    cultes = [s for s in await _cultes() if s.get("date") == dim and _dans_ville(s.get("ville"), ville)]
    evang = [e for e in await db.evangelisation_v2.find({}, {"_id": 0}).to_list(None)
             if (e.get("date_evangelisation") or e.get("created_at") or "") >= debut.date().isoformat() and _dans_ville(e.get("ville"), ville)]
    stars = [s for s in await db.stars.find({}, {"_id": 0}).to_list(None) if (s.get("created_at") or "") >= debut.isoformat() and _dans_ville(s.get("ville"), ville)]
    comp = [c for c in await db.competences.find({}, {"_id": 0}).to_list(None) if (c.get("created_at") or "") >= debut.isoformat() and _dans_ville(c.get("ville"), ville)]
    villes = await _villes(ville)
    lignes = []
    for vi in villes:
        tot = sum((s.get("nombre_fideles") or 0) + (s.get("nombre_stars") or 0) for s in cultes if s.get("ville") == vi)
        lignes.append([f"<b>{_e(vi)}</b>", str(sum(1 for v in nouveaux if v.get("city") == vi)), str(tot) if tot else "non saisi",
                       str(sum(e.get("nombre_personnes_evangelisees") or 0 for e in evang if e.get("ville") == vi)),
                       str(sum(e.get("nombre_nouvelles_naissances") or 0 for e in evang if e.get("ville") == vi))])
    corps = _tableau(["Ville", "Nouveaux arrivants", f"Culte du {_date_fr(dim)}", "Personnes évangélisées", "Nouvelles naissances"], lignes)
    corps += f"<p>Nouvelles STARS recensées : <b>{len(stars)}</b> · Nouvelles fiches dans la Matrice de compétence : <b>{len(comp)}</b></p>"
    return (f"Récap de la semaine du {_date_fr(debut)} au {_date_fr(maintenant)}",
            _gabarit("Récap hebdomadaire", f"La semaine de l'église{f' à {_e(ville)}' if ville else ''} en un coup d'œil : <b>{len(nouveaux)}</b> nouveaux arrivants.",
                     corps, f"{APP_URL}/tableau-de-bord", "Ouvrir le tableau de bord"))


CONTENUS = {"recap_accueil": contenu_recap_accueil, "recap_cultes": contenu_recap_cultes, "relance_cultes": contenu_relance_cultes,
            "relance_fiches": contenu_relance_fiches, "recap_direction": contenu_recap_direction}


# ---------- envoi ----------

async def _envoyer(a: str, sujet: str, corps_html: str):
    if not envoi_configure():
        raise HTTPException(status_code=503, detail="L'envoi des e-mails n'est pas encore configuré (clé Resend et adresse d'expédition).")
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.post("https://api.resend.com/emails", headers={"Authorization": f"Bearer {os.environ['RESEND_API_KEY']}"},
                              json={"from": os.environ["MAIL_FROM"], "to": [a], "subject": sujet, "html": corps_html})
    if r.status_code >= 300:
        raise HTTPException(status_code=502, detail=f"Envoi refusé par le service d'e-mails ({r.status_code}).")


async def _historiser(type_, sujet, nb, statut, detail=None, test=False):
    await db.mail_envois.insert_one({"id": str(uuid.uuid4()), "le": datetime.now(timezone.utc).isoformat(), "type": type_,
                                     "sujet": sujet, "destinataires": nb, "statut": statut, "detail": detail, "test": test})


async def executer(type_: str, conf: dict, maintenant: datetime) -> dict:
    """Envoie un type d'e-mail à ses destinataires (contenu calculé par ville). Renvoie le bilan."""
    par_ville = defaultdict(list)
    for d in conf.get("destinataires") or []:
        par_ville[d.get("ville") or None].append(d["email"])
    envoyes, erreurs, sujets = 0, 0, set()
    for ville, emails in par_ville.items():
        contenu = await CONTENUS[type_](ville, maintenant)
        if not contenu:
            continue
        sujet, corps = contenu
        sujets.add(sujet)
        for a in emails:
            try:
                await _envoyer(a, sujet, corps)
                envoyes += 1
            except HTTPException:
                erreurs += 1
    if envoyes or erreurs:
        await _historiser(type_, " / ".join(sorted(sujets)), envoyes, "ok" if not erreurs else "erreurs", f"{erreurs} échec(s)" if erreurs else None)
    return {"type": type_, "envoyes": envoyes, "erreurs": erreurs}


def _du_jour(type_: str, conf: dict, maintenant: datetime) -> bool:
    if not conf.get("actif") or not conf.get("destinataires"):
        return False
    return TYPES[type_]["frequence"] == "quotidien" or maintenant.weekday() == int(conf.get("jour") or 0)


@router.get("/mails/cron")
async def cron(authorization: Optional[str] = Header(None)):
    secret = os.environ.get("CRON_SECRET")
    if not secret or authorization != f"Bearer {secret}":
        raise HTTPException(status_code=401, detail="Non autorisé.")
    from utils.eglises import espace, toutes_les_eglises
    maintenant = datetime.now(timezone.utc)
    jour = maintenant.date().isoformat()
    bilan = {}
    # Chaque église active (avec le module e-mails) envoie ses propres e-mails, depuis ses propres données
    for e in await toutes_les_eglises():
        if not e.get("actif", True) or "emails" in (e.get("modules_off") or []):
            continue
        async with espace(e["id"]):
            if await db.mail_parametres.find_one({"id": f"cron-{jour}"}):
                bilan[e["id"]] = "déjà fait"  # une seule tournée par jour, même si l'appel est répété
                continue
            await db.mail_parametres.insert_one({"id": f"cron-{jour}", "le": maintenant.isoformat()})
            config = await _config()
            bilan[e["id"]] = [await executer(t, c, maintenant) for t, c in config.items() if _du_jour(t, c, maintenant)]
    return {"jour": jour, "bilan": bilan}


# ---------- administration ----------

@router.get("/mails/config")
async def lire_config(user: dict = Depends(ADMIN)):
    config = await _config()
    return {"envoi_configure": envoi_configure(), "expediteur": os.environ.get("MAIL_FROM"), "planification": bool(os.environ.get("CRON_SECRET")),
            "heure": "chaque jour vers 18 h (heure de Paris)", "jours": JOURS, "villes": await _villes(),
            "types": [{"id": t, **m, **config[t]} for t, m in TYPES.items()]}


@router.put("/mails/config/{type_}")
async def ecrire_config(type_: str, c: ConfigType, user: dict = Depends(ADMIN)):
    if type_ not in TYPES:
        raise HTTPException(status_code=404, detail="Type d'e-mail inconnu.")
    vus, dest = set(), []
    for d in c.destinataires:
        e = d.email.strip().lower()
        if not _EMAIL.match(e):
            raise HTTPException(status_code=400, detail=f"Adresse invalide : {d.email}")
        if (e, d.ville) not in vus:
            vus.add((e, d.ville))
            dest.append({"email": e, "ville": d.ville or None})
    doc = await db.mail_parametres.find_one({"id": "config"}, {"_id": 0}) or {"id": "config", "types": {}}
    doc.setdefault("types", {})[type_] = {"actif": c.actif, "destinataires": dest, "jour": max(0, min(6, c.jour))}
    await db.mail_parametres.update_one({"id": "config"}, {"$set": {"types": doc["types"]}}, upsert=True)
    return {"ok": True, **doc["types"][type_]}


@router.get("/mails/apercu/{type_}")
async def apercu(type_: str, ville: Optional[str] = None, user: dict = Depends(ADMIN)):
    if type_ not in CONTENUS:
        raise HTTPException(status_code=404, detail="Type d'e-mail inconnu.")
    contenu = await CONTENUS[type_](ville or None, datetime.now(timezone.utc))
    if not contenu:
        return {"vide": True, "sujet": None, "html": None}
    return {"vide": False, "sujet": contenu[0], "html": contenu[1]}


class Test(BaseModel):
    email: str
    ville: Optional[str] = None


@router.post("/mails/test/{type_}")
async def tester(type_: str, t: Test, user: dict = Depends(ADMIN)):
    if type_ not in CONTENUS:
        raise HTTPException(status_code=404, detail="Type d'e-mail inconnu.")
    if not _EMAIL.match(t.email.strip()):
        raise HTTPException(status_code=400, detail="Adresse invalide.")
    contenu = await CONTENUS[type_](t.ville or None, datetime.now(timezone.utc))
    if not contenu:
        raise HTTPException(status_code=400, detail="Rien à envoyer aujourd'hui pour cet e-mail (aucune donnée concernée).")
    await _envoyer(t.email.strip(), "[Test] " + contenu[0], contenu[1])
    await _historiser(type_, "[Test] " + contenu[0], 1, "ok", test=True)
    return {"ok": True}


@router.get("/mails/historique")
async def historique(user: dict = Depends(ADMIN)):
    envois = await db.mail_envois.find({}, {"_id": 0}).to_list(None)
    envois.sort(key=lambda e: e.get("le") or "", reverse=True)
    return envois[:100]
