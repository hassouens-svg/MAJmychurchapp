"""
Base de données des fidèles : une fiche par personne, rassemblée depuis tous les modules
(nouveaux arrivants, discipolat, Familles d'Impact, STARS, Matrice de compétence).

Les doublons sont fusionnés par téléphone, puis e-mail, puis nom + prénom + ville.
Réservé à la direction (Administrateur, pasteur) ; un Berger d'Église ne voit que sa ville.
"""
import re
import unicodedata
import urllib.parse
from typing import Optional

from fastapi import APIRouter, Depends

from utils.auth import require_account
from utils.database import db
from utils.static_data import STATIC_BERGERIES_DISCIPLES

router = APIRouter()


def _norm(t) -> str:
    t = unicodedata.normalize("NFD", str(t or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", t)


def _tel(t) -> str:
    chiffres = re.sub(r"\D", "", str(t or ""))
    return chiffres[-9:] if len(chiffres) >= 8 else ""


class _Fusion:
    def __init__(self):
        self.fiches, self.index = [], {}

    def _cles(self, f):
        cles = []
        if f.get("telephone") and _tel(f["telephone"]):
            cles.append("t:" + _tel(f["telephone"]))
        if f.get("email"):
            cles.append("e:" + f["email"].strip().lower())
        prenom, nom = _norm(f.get("prenom")), _norm(f.get("nom"))
        if prenom and nom:  # un prénom seul ne suffit pas à reconnaître quelqu'un
            cles.append(f"n:{prenom}|{nom}|{_norm(f.get('ville'))}")
        return cles

    def ajouter(self, f: dict, lien: Optional[str] = None):
        cible = self.index.get(lien) if lien else None
        if cible is None:
            cible = next((self.index[c] for c in self._cles(f) if c in self.index), None)
        if cible is None:
            cible = {"id": f["id"], "sources": [], "groupes": []}
            self.fiches.append(cible)
        for k, v in f.items():
            if k in ("sources", "groupes"):
                cible[k].extend(x for x in v if x and x not in cible[k])
            elif v not in (None, "", []) and cible.get(k) in (None, "", []):
                cible[k] = v
        for c in self._cles(cible) + [f["id"]]:
            self.index.setdefault(c, cible)


@router.get("/fideles")
async def fideles(ville: Optional[str] = None,
                  user: dict = Depends(require_account("super_admin", "pasteur", "responsable_eglise"))):
    if user.get("role") == "responsable_eglise" and user.get("city"):
        ville = user["city"]
    ville = urllib.parse.unquote(ville) if ville and ville != "all" else None

    if hasattr(db, "precharger"):
        await db.precharger("visitors", "bergeries_disciples", "deleted_bergeries_disciples", "membres_disciples",
                            "familles_impact", "fi_membres", "membres_fi", "stars", "competences")

    f = _Fusion()

    # 1. Nouveaux arrivants (fiches d'accueil)
    for v in await db.visitors.find({"deleted": {"$ne": True}}, {"_id": 0}).to_list(None):
        f.ajouter({
            "id": "v-" + str(v.get("id")), "prenom": v.get("firstname"), "nom": v.get("lastname"),
            "telephone": v.get("phone"), "email": v.get("email"), "adresse": v.get("address"), "ville": v.get("city"),
            "photo_url": v.get("photo_url"), "tranche_age": v.get("age_range"), "canal": v.get("arrival_channel"),
            "arrivee": v.get("visit_date"), "promo": v.get("assigned_month"),
            "statut_accueil": "Suivi arrêté" if v.get("tracking_stopped") else ("Ancien" if v.get("is_ancien") else "Nouvel arrivant"),
            "niveau_discipolat": v.get("manual_discipolat_status") or v.get("discipolat_level"),
            "est_disciple": v.get("est_disciple") or None, "commentaires": v.get("comments"),
            "sources": ["Accueil"], "visitor_id": v.get("id"),
        })

    # 2. Discipolat (membres des groupes de disciples)
    supprimes = {d.get("bergerie_id") for d in await db.deleted_bergeries_disciples.find({}, {"_id": 0}).to_list(None)}
    groupes = {g["id"]: g for g in await db.bergeries_disciples.find({}, {"_id": 0}).to_list(None)}
    for s in STATIC_BERGERIES_DISCIPLES:
        if s["id"] not in groupes and s["id"] not in supprimes:
            groupes[s["id"]] = s
    for m in await db.membres_disciples.find({}, {"_id": 0}).to_list(None):
        g = groupes.get(m.get("bergerie_id")) or {}
        f.ajouter({
            "id": "d-" + str(m.get("id")), "prenom": m.get("prenom"), "nom": m.get("nom"),
            "telephone": m.get("telephone"), "ville": g.get("ville"), "profession": m.get("profession"),
            "niveau_discipolat": m.get("manual_discipolat_status") or m.get("discipolat_level"),
            "est_disciple": m.get("est_disciple") or None, "commentaires": m.get("informations"),
            "sources": ["Discipolat"], "groupes": [g.get("nom")] if g.get("nom") else [],
        })

    # 3. Familles d'Impact
    fis = {x["id"]: x for x in await db.familles_impact.find({}, {"_id": 0, "id": 1, "nom": 1, "ville": 1}).to_list(None)}
    for coll in ("fi_membres", "membres_fi"):
        for m in await db[coll].find({}, {"_id": 0}).to_list(None):
            fi = fis.get(m.get("fi_id")) or {}
            lien = ("v-" + str(m["nouveau_arrivant_id"])) if m.get("nouveau_arrivant_id") else None
            f.ajouter({
                "id": "fi-" + str(m.get("id")), "prenom": m.get("prenom"), "nom": m.get("nom"),
                "telephone": m.get("telephone"), "ville": fi.get("ville"),
                "sources": ["Famille d'Impact"], "groupes": ["FI " + fi["nom"]] if fi.get("nom") else [],
            }, lien)

    # 4. STARS
    for s in await db.stars.find({}, {"_id": 0}).to_list(None):
        f.ajouter({
            "id": "s-" + str(s.get("id")), "prenom": s.get("prenom"), "nom": s.get("nom"), "ville": s.get("ville"),
            "departements": s.get("departements") or [], "statut_star": s.get("statut"),
            "anniversaire": f"{int(s['jour_naissance']):02d}/{int(s['mois_naissance']):02d}"
            if s.get("jour_naissance") and s.get("mois_naissance") else None,
            "sources": ["STAR"],
        })

    # 5. Matrice de compétence
    for c in await db.competences.find({}, {"_id": 0}).to_list(None):
        lien = ("s-" + str(c["star_id"])) if c.get("star_id") else None
        f.ajouter({
            "id": "c-" + str(c.get("id")), "prenom": c.get("prenom"), "nom": c.get("nom"), "ville": c.get("ville"),
            "telephone": c.get("telephone"), "email": c.get("email"), "photo_url": c.get("photo_url"),
            "profession": c.get("metier"), "domaine": c.get("domaine"), "situation": c.get("situation"),
            "sources": ["Matrice de compétence"],
        }, lien)

    fiches = [x for x in f.fiches if (x.get("prenom") or x.get("nom"))]
    for x in fiches:
        x.pop("visitor_id", None)
    villes = sorted({x["ville"] for x in fiches if x.get("ville")})
    if ville:
        fiches = [x for x in fiches if x.get("ville") == ville]
    fiches.sort(key=lambda x: (_norm(x.get("nom")), _norm(x.get("prenom"))))
    return {"ville": ville, "ville_imposee": user.get("role") == "responsable_eglise", "villes": villes, "fiches": fiches}
