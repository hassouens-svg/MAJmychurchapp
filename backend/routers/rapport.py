"""Rapport État des Lieux de l'Église"""
import logging
import urllib.parse
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from typing import Optional
from utils.database import db
from utils.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/rapport/etat-lieux")
async def get_etat_lieux(
    ville: str,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Générer les données pour le rapport État des Lieux de l'Église"""
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Accès réservé aux pasteurs et super admin")
    
    decoded_ville = urllib.parse.unquote(ville)
    
    try:
        # === 1. PERSONNES REÇUES ===
        visitors_query = {"city": decoded_ville, "tracking_stopped": {"$ne": True}, "deleted": {"$ne": True}}
        if date_from:
            visitors_query["visit_date"] = {"$gte": date_from}
        if date_to:
            visitors_query.setdefault("visit_date", {})
            if isinstance(visitors_query["visit_date"], dict):
                visitors_query["visit_date"]["$lte"] = date_to
            else:
                visitors_query["visit_date"] = {"$gte": date_from, "$lte": date_to}
        
        all_visitors = await db.visitors.find(visitors_query, {"_id": 0}).to_list(5000)
        
        # Stats par canal
        canaux = {}
        types_na = {}
        for v in all_visitors:
            canal = v.get("arrival_channel", "Non renseigné") or "Non renseigné"
            canaux[canal] = canaux.get(canal, 0) + 1
            for t in (v.get("types") or []):
                types_na[t] = types_na.get(t, 0) + 1
        
        # Stats par mois
        visitors_par_mois = {}
        for v in all_visitors:
            m = (v.get("visit_date") or "")[:7]
            if m:
                visitors_par_mois[m] = visitors_par_mois.get(m, 0) + 1
        
        # === 2. DISCIPOLAT ===
        familles = await db.familles_disciple.find({"ville": decoded_ville}, {"_id": 0}).to_list(50)
        
        groupes_disciples = await db.bergeries_disciples.find({}, {"_id": 0, "id": 1, "nom": 1, "famille_disciple_id": 1}).to_list(500)
        
        total_membres_disc = 0
        disc_stats = {"confirme": 0, "intermediaire": 0, "debutant": 0, "non_classe": 0}
        familles_detail = []
        
        for fam in familles:
            fam_groupes = [g for g in groupes_disciples if g.get("famille_disciple_id") == fam.get("id")]
            fam_total = 0
            for g in fam_groupes:
                count = await db.membres_disciples.count_documents({"bergerie_id": g["id"]})
                fam_total += count
                membres = await db.membres_disciples.find(
                    {"bergerie_id": g["id"]},
                    {"_id": 0, "manual_discipolat_status": 1, "discipolat_level": 1}
                ).to_list(500)
                for m in membres:
                    level = m.get("manual_discipolat_status") or m.get("discipolat_level") or "Non classé"
                    nl = level.lower().replace('é', 'e').replace('è', 'e')
                    if 'confirm' in nl:
                        disc_stats["confirme"] += 1
                    elif 'interm' in nl:
                        disc_stats["intermediaire"] += 1
                    elif 'debut' in nl:
                        disc_stats["debutant"] += 1
                    else:
                        disc_stats["non_classe"] += 1
            
            total_membres_disc += fam_total
            familles_detail.append({
                "nom": fam.get("nom", ""),
                "responsable": fam.get("responsable", ""),
                "groupes": len(fam_groupes),
                "membres": fam_total
            })
        
        # === 3. FAMILLES D'IMPACT ===
        fis = await db.familles_impact.find({"ville": decoded_ville}, {"_id": 0}).to_list(500)
        fi_count = len(fis)
        secteurs = {s["id"]: s.get("nom", "") for s in await db.secteurs.find({"ville": decoded_ville}, {"_id": 0}).to_list(200)}

        def in_period(d):
            d = (d or "")[:10]
            return bool(d) and (not date_from or d >= date_from) and (not date_to or d <= date_to)

        fi_detail = []
        fi_total_membres = 0
        fi_total_presences = 0
        fi_total_reunions = 0
        for fi in fis:
            membres_a = await db.membres_fi.find({"fi_id": fi["id"]}, {"_id": 0, "id": 1}).to_list(2000)
            membres_b = await db.fi_membres.find({"fi_id": fi["id"]}, {"_id": 0, "id": 1}).to_list(2000)
            pilotes = await db.fi_pilotes.count_documents({"fi_id": fi["id"]}) or len(fi.get("pilote_ids") or [])
            reunions = {}
            for p in await db.fi_presences.find({"fi_id": fi["id"]}, {"_id": 0}).to_list(5000):
                if in_period(p.get("date")):
                    reunions[p["date"][:10]] = reunions.get(p["date"][:10], 0) + (p.get("nombre_presents") or len(p.get("presents") or []))
            ids_a = [m["id"] for m in membres_a]
            if ids_a:
                for p in await db.presences_fi.find({"membre_fi_id": {"$in": ids_a}, "present": True}, {"_id": 0, "date": 1}).to_list(10000):
                    if in_period(p.get("date")):
                        reunions[p["date"][:10]] = reunions.get(p["date"][:10], 0) + 1
            nb_membres = len(membres_a) + len(membres_b)
            total_pres = sum(reunions.values())
            fi_total_membres += nb_membres
            fi_total_presences += total_pres
            fi_total_reunions += len(reunions)
            fi_detail.append({
                "nom": fi.get("nom", ""),
                "secteur": secteurs.get(fi.get("secteur_id"), ""),
                "adresse": fi.get("adresse", ""),
                "pilotes": pilotes,
                "membres": nb_membres,
                "reunions": len(reunions),
                "moyenne_presents": round(total_pres / len(reunions), 1) if reunions else 0,
            })
        fi_detail.sort(key=lambda x: -x["membres"])
        
        # === 4. PRIÈRES ===
        stats_prieres = await db.mpi_stats_prieres.find(
            {"ville": decoded_ville},
            {"_id": 0}
        ).sort("mois", 1).to_list(100)
        
        total_tour = sum(s.get("tour_heures", 0) for s in stats_prieres)
        total_chaine = sum(s.get("chaine_heures", 0) for s in stats_prieres)
        
        # === 5. ÉVANGÉLISATION ===
        evangs = [e for e in await db.evangelisation_v2.find({"ville": decoded_ville}, {"_id": 0}).to_list(5000) if in_period(e.get("date_evangelisation"))]
        ev_tot = {"gagneurs": 0, "evangelisees": 0, "naissances": 0}
        ev_mois, ev_type, ev_groupes = {}, {}, {}
        for e in evangs:
            g = e.get("nombre_gagneurs_ames") or 0
            n = e.get("nombre_personnes_evangelisees") or 0
            nn = e.get("nombre_nouvelles_naissances") or 0
            ev_tot["gagneurs"] += g
            ev_tot["evangelisees"] += n
            ev_tot["naissances"] += nn
            m = e["date_evangelisation"][:7]
            ev_mois.setdefault(m, {"sorties": 0, "evangelisees": 0, "naissances": 0})
            ev_mois[m]["sorties"] += 1
            ev_mois[m]["evangelisees"] += n
            ev_mois[m]["naissances"] += nn
            t = "Eglise" if e.get("type_evangelisation") == "eglise" else (e.get("famille_impact_nom") and "Famille d'Impact") or "Bergerie / Groupe"
            ev_type[t] = ev_type.get(t, 0) + 1
            nom = e.get("bergerie_nom") or e.get("famille_impact_nom") or "Eglise"
            ev_groupes.setdefault(nom, {"nom": nom, "sorties": 0, "gagneurs": 0, "evangelisees": 0, "naissances": 0})
            ev_groupes[nom]["sorties"] += 1
            ev_groupes[nom]["gagneurs"] += g
            ev_groupes[nom]["evangelisees"] += n
            ev_groupes[nom]["naissances"] += nn
        evangelisation_count = len(evangs)
        
        # === 6. STARS ===
        stars_count = await db.stars.count_documents({"ville": decoded_ville, "statut": "actif"})
        
        return {
            "ville": decoded_ville,
            "date_from": date_from,
            "date_to": date_to,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "personnes_recues": {
                "total": len(all_visitors),
                "par_canal": canaux,
                "par_type": types_na,
                "par_mois": dict(sorted(visitors_par_mois.items()))
            },
            "discipolat": {
                "familles": len(familles),
                "familles_detail": familles_detail,
                "total_membres": total_membres_disc,
                "stats": disc_stats
            },
            "familles_impact": {
                "total": fi_count,
                "secteurs": len(secteurs),
                "total_membres": fi_total_membres,
                "total_reunions": fi_total_reunions,
                "total_presences": fi_total_presences,
                "detail": fi_detail
            },
            "prieres": {
                "total_tour_heures": total_tour,
                "total_chaine_heures": total_chaine,
                "total_heures": total_tour + total_chaine,
                "details_mensuels": stats_prieres
            },
            "evangelisation": {
                "total_sorties": evangelisation_count,
                "total_gagneurs": ev_tot["gagneurs"],
                "total_evangelisees": ev_tot["evangelisees"],
                "total_naissances": ev_tot["naissances"],
                "par_mois": dict(sorted(ev_mois.items())),
                "par_type": ev_type,
                "par_groupe": sorted(ev_groupes.values(), key=lambda x: -x["evangelisees"])
            },
            "stars": {
                "total_actifs": stars_count
            }
        }
    except Exception as e:
        logger.error(f"Erreur etat_lieux: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
