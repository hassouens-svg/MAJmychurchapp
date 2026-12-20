"""
Lettre d'encouragement de la page « Familles de disciples » du site public.

Les visiteurs s'inscrivent depuis le site (prénom, e-mail, téléphone facultatif). Chaque semaine, le jour choisi
dans l'Hyper Admin, ils reçoivent un message d'encouragement (tournant dans la liste) et le programme de la semaine.
Tout est rangé dans le registre de l'Hyper Admin (tables « hyper__site_abonnes » et « hyper__site_lettre_envois »),
séparé des données des églises. L'envoi passe par Resend, comme les e-mails automatiques.
"""
import html
import os
import re
import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from routers.hyper import _noter, hyper
from routers.mails import _envoyer, envoi_configure
from utils.database import db
from utils.eglises import registre

router = APIRouter()
SITE_URL = os.environ.get("SITE_URL") or (os.environ.get("APP_URL", "https://mychurchapp-puce.vercel.app").rstrip("/") + "/site")
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _e(t) -> str:
    return html.escape(str(t if t is not None else ""))


async def _site() -> dict:
    from routers.site import _contenu
    return await _contenu()


def _lettre(site: dict) -> dict:
    return ((site.get("pages") or {}).get("fdd") or {}).get("lettre") or {}


def _encouragement(lettre: dict, maintenant: datetime) -> dict:
    liste = [x for x in lettre.get("encouragements") or [] if (x.get("texte") or "").strip()]
    if not liste:
        return {"titre": "", "texte": ""}
    return liste[maintenant.isocalendar()[1] % len(liste)]


def _ligne(p: dict) -> str:
    gris = "".join(f'<br><span style="color:#6b7280">{_e(p[k])}</span>' for k in ("horaire", "lieu") if p.get(k))
    return (f'<tr><td style="padding:10px 0;border-top:1px solid #eee;width:110px;color:#56195b;font-weight:bold;vertical-align:top">'
            f'{_e(p.get("jour"))}</td><td style="padding:10px 0;border-top:1px solid #eee"><b>{_e(p.get("titre"))}</b>{gris}</td></tr>')


def message(site: dict, abonne: dict, maintenant: datetime) -> tuple:
    """Sujet et corps HTML de la lettre pour un abonné."""
    lettre = _lettre(site)
    enc = _encouragement(lettre, maintenant)
    nom = site.get("nom") or "Impact Centre Chrétien"
    lignes = "".join(_ligne(p) for p in site.get("programme") or [] if p.get("titre"))
    texte = "<br>".join(_e(l) for l in (enc.get("texte") or "").split("\n"))
    programme = (f'<h3 style="margin:26px 0 6px;font-size:16px">Cette semaine à l’église</h3>'
                 f'<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">{lignes}</table>') if lignes else ""
    desinscription = f"{SITE_URL}/desinscription?j={abonne.get('jeton', '')}"
    sujet = lettre.get("sujet") or "Un mot pour votre semaine"
    corps = f"""<!doctype html><html><body style="margin:0;background:#f6f1f6;font-family:Arial,Helvetica,sans-serif;color:#1d0b1f">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1f6;padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#56195b;padding:26px 28px;color:#ffffff"><div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.8">{_e(nom)}</div>
<div style="font-size:24px;font-weight:bold;margin-top:6px">{_e(enc.get('titre') or sujet)}</div></td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.65">
<p style="margin:0 0 14px">Bonjour {_e(abonne.get('prenom') or '')},</p>
<p style="margin:0 0 22px">{texte}</p>
{programme}
<p style="margin:26px 0 0"><a href="{_e(SITE_URL)}/familles-de-disciples" style="display:inline-block;background:#56195b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">Voir les rendez-vous</a></p>
</td></tr><tr><td style="padding:16px 28px;background:#faf7fa;color:#6b7280;font-size:12px;line-height:1.5">
Vous recevez ce message parce que vous vous êtes inscrit sur le site de {_e(nom)}.
<a href="{_e(desinscription)}" style="color:#56195b">Se désinscrire en un clic</a>.</td></tr>
</table></td></tr></table></body></html>"""
    return sujet, corps


# --------------------------------------------------------------------------- public

class Inscription(BaseModel):
    prenom: str = ""
    email: str = ""
    telephone: Optional[str] = None
    encouragement: bool = False
    majeur: bool = False
    site_web: str = ""  # champ piège


@router.post("/site/lettre/inscription")
async def inscription(i: Inscription):
    if i.site_web:
        raise HTTPException(status_code=400, detail="Envoi refusé.")
    prenom, email = i.prenom.strip()[:60], i.email.strip().lower()[:120]
    if not prenom or not _EMAIL.match(email):
        raise HTTPException(status_code=400, detail="Indiquez votre prénom et une adresse e-mail valide.")
    if not i.encouragement:
        raise HTTPException(status_code=400, detail="Cochez la case pour recevoir les messages d'encouragement.")
    if not i.majeur:
        raise HTTPException(status_code=400, detail="L'inscription est réservée aux personnes de 18 ans ou plus.")
    tel = (i.telephone or "").strip()[:30] or None
    async with registre():
        deja = await db.site_abonnes.find_one({"email": email}, {"_id": 0})
        if deja:
            await db.site_abonnes.update_one({"id": deja["id"]}, {"$set": {"prenom": prenom, "telephone": tel or deja.get("telephone")}})
            abonne = {**deja, "prenom": prenom}
        else:
            abonne = {"id": str(uuid.uuid4()), "prenom": prenom, "email": email, "telephone": tel,
                      "jeton": secrets.token_urlsafe(24), "cree": datetime.now(timezone.utc).isoformat()}
            await db.site_abonnes.insert_one(dict(abonne))
    if not deja and envoi_configure():
        try:
            site = await _site()
            sujet, corps = message(site, abonne, datetime.now(timezone.utc))
            await _envoyer(email, f"Bienvenue · {sujet}", corps)
        except HTTPException:
            pass  # l'inscription reste valable même si le message de bienvenue n'est pas parti
    return {"message": "Merci ! Vous recevrez un mot d'encouragement chaque semaine."}


class Jeton(BaseModel):
    jeton: str


@router.post("/site/lettre/desinscription")
async def desinscription(j: Jeton):
    if not j.jeton or len(j.jeton) > 80:
        raise HTTPException(status_code=400, detail="Lien invalide.")
    async with registre():
        a = await db.site_abonnes.find_one({"jeton": j.jeton}, {"_id": 0, "id": 1})
        if a:
            await db.site_abonnes.delete_one({"id": a["id"]})
    return {"message": "C'est fait : vous ne recevrez plus de messages, et vos informations ont été effacées."}


# --------------------------------------------------------------------------- envoi

async def envoyer_a_tous(maintenant: datetime, test_a: Optional[str] = None) -> dict:
    site = await _site()
    if test_a:
        sujet, corps = message(site, {"prenom": "Test", "jeton": "test"}, maintenant)
        await _envoyer(test_a, f"[Test] {sujet}", corps)
        return {"envoyes": 1, "erreurs": 0}
    async with registre():
        abonnes = await db.site_abonnes.find({}, {"_id": 0}).to_list(20000)
    envoyes = erreurs = 0
    for a in abonnes:
        sujet, corps = message(site, a, maintenant)
        try:
            await _envoyer(a["email"], sujet, corps)
            envoyes += 1
        except HTTPException:
            erreurs += 1
    async with registre():
        an, sem, _ = maintenant.isocalendar()
        await db.site_lettre_envois.insert_one({"id": str(uuid.uuid4()), "le": maintenant.isoformat(), "semaine": f"{an}-{sem:02d}",
                                                 "envoyes": envoyes, "erreurs": erreurs})
    return {"envoyes": envoyes, "erreurs": erreurs}


@router.get("/site/lettre/cron")
async def cron(authorization: Optional[str] = Header(None)):
    secret = os.environ.get("CRON_SECRET")
    if not secret or authorization != f"Bearer {secret}":
        raise HTTPException(status_code=401, detail="Non autorisé.")
    maintenant = datetime.now(timezone.utc)
    lettre = _lettre(await _site())
    if not lettre.get("actif") or not envoi_configure():
        return {"envoi": "désactivé"}
    if maintenant.weekday() != int(lettre.get("jour") or 0):
        return {"envoi": "pas aujourd'hui"}
    an, sem, _ = maintenant.isocalendar()
    async with registre():
        if await db.site_lettre_envois.find_one({"semaine": f"{an}-{sem:02d}"}):
            return {"envoi": "déjà fait cette semaine"}
    return await envoyer_a_tous(maintenant)


# --------------------------------------------------------------------------- Hyper Admin

@router.get("/hyper/site/lettre")
async def lettre_etat(_: dict = Depends(hyper)):
    async with registre():
        abonnes = await db.site_abonnes.find({}, {"_id": 0, "jeton": 0}).to_list(20000)
        envois = await db.site_lettre_envois.find({}, {"_id": 0}).to_list(500)
    abonnes.sort(key=lambda a: a.get("cree") or "", reverse=True)
    envois.sort(key=lambda e: e.get("le") or "", reverse=True)
    return {"envoi_configure": envoi_configure(), "planification": bool(os.environ.get("CRON_SECRET")),
            "abonnes": abonnes, "envois": envois[:20]}


@router.get("/hyper/site/lettre/apercu")
async def lettre_apercu(_: dict = Depends(hyper)):
    sujet, corps = message(await _site(), {"prenom": "Marie", "jeton": "apercu"}, datetime.now(timezone.utc))
    return {"sujet": sujet, "html": corps}


class Test(BaseModel):
    email: str


@router.post("/hyper/site/lettre/test")
async def lettre_test(t: Test, _: dict = Depends(hyper)):
    if not _EMAIL.match(t.email.strip()):
        raise HTTPException(status_code=400, detail="Adresse e-mail invalide.")
    await envoyer_a_tous(datetime.now(timezone.utc), test_a=t.email.strip())
    return {"message": "Message de test envoyé."}


@router.post("/hyper/site/lettre/envoyer")
async def lettre_envoyer(_: dict = Depends(hyper)):
    if not envoi_configure():
        raise HTTPException(status_code=503, detail="L'envoi des e-mails n'est pas encore configuré (clé Resend et adresse d'expédition).")
    r = await envoyer_a_tous(datetime.now(timezone.utc))
    await _noter("lettre_envoyee", **r)
    return r


@router.delete("/hyper/site/lettre/abonnes/{aid}")
async def lettre_supprimer(aid: str, _: dict = Depends(hyper)):
    async with registre():
        if not await db.site_abonnes.find_one({"id": aid}, {"_id": 0, "id": 1}):
            raise HTTPException(status_code=404, detail="Abonné introuvable.")
        await db.site_abonnes.delete_one({"id": aid})
    await _noter("abonne_supprime", abonne=aid)
    return {"ok": True}
