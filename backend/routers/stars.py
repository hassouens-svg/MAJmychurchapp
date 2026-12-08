"""Stars + Remontees + Planning Stars + Agenda"""
from fastapi import APIRouter, HTTPException, Depends, status, Body, Request, Header, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta, date
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from utils.database import db
from utils.auth import get_current_user, is_super_admin, is_superviseur, hash_password, verify_password, create_access_token, security
import uuid
from uuid import uuid4
import urllib.parse
import logging

logger = logging.getLogger(__name__)

from models.schemas import Star, StarCreate, StarUpdate
from routers.competences import CompetenceIn, enregistrer_competence

router = APIRouter()

# ==================== MINISTERE STARS ENDPOINTS ====================

@router.post("/stars")
async def create_star(star: StarCreate, current_user: dict = Depends(get_current_user)):
    """Créer une star (admin authentifié)"""
    # Si ville non fournie, utiliser celle de l'utilisateur connecté
    ville = star.ville if star.ville else current_user.get("city", "")
    
    star_obj = Star(
        prenom=star.prenom,
        nom=star.nom,
        jour_naissance=star.jour_naissance,
        mois_naissance=star.mois_naissance,
        departements=star.departements,
        ville=ville,
        statut="actif"
    )
    
    await db.stars.insert_one(star_obj.model_dump())
    return {"message": "Star créée avec succès", "id": star_obj.id}


class StarRecensement(StarCreate):
    # Rubrique facultative « Matrice de compétence » du recensement
    competence: Optional[CompetenceIn] = None


@router.post("/stars/public/register")
async def create_star_public(star: StarRecensement):
    """Créer une star (recensement public - sans authentification)"""
    if not star.ville:
        raise HTTPException(status_code=400, detail="La ville est obligatoire")
    
    if not star.departements or len(star.departements) == 0:
        raise HTTPException(status_code=400, detail="Au moins un département est obligatoire")
    
    star_obj = Star(
        prenom=star.prenom,
        nom=star.nom,
        jour_naissance=star.jour_naissance,
        mois_naissance=star.mois_naissance,
        departements=star.departements,
        ville=star.ville,
        statut="actif"
    )
    if star.competence:
        # La fiche de compétence reprend l'identité et la ville du recensement
        star.competence.prenom, star.competence.nom, star.competence.ville = star.prenom, star.nom, star.ville
        await enregistrer_competence(star.competence, "recensement_stars", star_obj.id)

    await db.stars.insert_one(star_obj.model_dump())
    return {"message": "Inscription réussie! Merci pour votre engagement.", "id": star_obj.id}


@router.get("/stars")
async def get_stars(current_user: dict = Depends(get_current_user)):
    """Récupérer toutes les stars (avec permissions)"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    
    # Responsable d'église voit seulement sa ville
    if current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    
    stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    return stars


@router.get("/stars/departement/{departement}")
async def get_stars_by_departement(departement: str, ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Récupérer les stars d'un département spécifique"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {"departements": departement}
    
    # Filtrer par ville si spécifié
    if ville and ville != 'all':
        query["ville"] = ville
    elif current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    elif current_user["role"] == "respo_departement":
        # Respo_departement voit seulement sa ville
        query["ville"] = current_user["city"]
    
    stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    return stars


@router.get("/stars/multi-departements")
async def get_stars_multi_departements(current_user: dict = Depends(get_current_user)):
    """Récupérer les stars qui servent dans plusieurs départements"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    if current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    
    all_stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    # Filtrer ceux qui ont plus d'un département
    multi_dept_stars = [s for s in all_stars if len(s.get("departements", [])) > 1]
    
    return multi_dept_stars


@router.get("/stars/single-departement")
async def get_stars_single_departement(ville: str = None, current_user: dict = Depends(get_current_user)):
    """Récupérer les stars qui servent dans un seul département"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    if ville:
        query["ville"] = ville
    elif current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    
    all_stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    # Filtrer ceux qui ont exactement un département
    single_dept_stars = []
    for s in all_stars:
        depts = s.get("departements", [])
        if len(depts) == 1:
            single_dept_stars.append({
                "prenom": s.get("prenom"),
                "nom": s.get("nom"),
                "departement": depts[0],
                "statut": s.get("statut", "actif"),
                "ville": s.get("ville")
            })
    
    return single_dept_stars


@router.get("/stars/public/single-departement")
async def get_stars_single_departement_public(ville: str = None):
    """Récupérer les stars qui servent dans un seul département (public)"""
    query = {}
    if ville:
        query["ville"] = ville
    
    all_stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    # Filtrer ceux qui ont exactement un département
    single_dept_stars = []
    for s in all_stars:
        depts = s.get("departements", [])
        if len(depts) == 1:
            single_dept_stars.append({
                "prenom": s.get("prenom"),
                "nom": s.get("nom"),
                "departement": depts[0],
                "statut": s.get("statut", "actif"),
                "ville": s.get("ville")
            })
    
    return single_dept_stars


@router.get("/stars/list")
async def get_stars_list(statut: str = None, ville: str = None, current_user: dict = Depends(get_current_user)):
    """Récupérer la liste des stars avec filtres optionnels (statut, ville)"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    if statut:
        query["statut"] = statut
    if ville:
        query["ville"] = ville
    elif current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    
    stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    # Formater la réponse
    result = []
    for s in stars:
        result.append({
            "id": s.get("id"),
            "prenom": s.get("prenom"),
            "nom": s.get("nom"),
            "departements": s.get("departements", []),
            "departement": s.get("departements", [""])[0] if s.get("departements") else "",
            "statut": s.get("statut", "actif"),
            "ville": s.get("ville")
        })
    
    return result



# ==================== MY PRESENTS (BADGEAGE STARS) ====================

@router.post("/stars/badge")
async def badge_star(data: dict):
    """Badger une star (public - pas d'authentification).
    Enregistre la présence avec date, heure, minute."""
    try:
        star_id = data.get("star_id")
        ville = data.get("ville")
        departement = data.get("departement")
        
        if not star_id or not ville or not departement:
            raise HTTPException(status_code=400, detail="star_id, ville et departement requis")
        
        # Vérifier que la star existe
        star = await db.stars.find_one({"id": star_id}, {"_id": 0})
        if not star:
            raise HTTPException(status_code=404, detail="Star non trouvée")
        
        now = datetime.now(timezone.utc)
        
        badge_doc = {
            "id": str(uuid4()),
            "star_id": star_id,
            "star_prenom": star.get("prenom", ""),
            "star_nom": star.get("nom", ""),
            "ville": ville,
            "departement": departement,
            "date": now.strftime("%Y-%m-%d"),
            "heure": now.strftime("%H:%M"),
            "timestamp": now.isoformat(),
            "created_at": now.isoformat()
        }
        
        await db.badges_stars.insert_one(badge_doc)
        
        return {
            "message": f"Présence enregistrée pour {star.get('prenom', '')} {star.get('nom', '')}",
            "date": badge_doc["date"],
            "heure": badge_doc["heure"]
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur badge_star: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stars/badges")
async def get_badges(ville: Optional[str] = None, departement: Optional[str] = None, 
                     date: Optional[str] = None):
    """Récupérer l'historique des badges (public en lecture)"""
    try:
        query = {}
        if ville:
            query["ville"] = urllib.parse.unquote(ville)
        if departement:
            query["departement"] = urllib.parse.unquote(departement)
        if date:
            query["date"] = date
        
        badges = await db.badges_stars.find(query, {"_id": 0}).sort("timestamp", -1).to_list(1000)
        return {"badges": badges}
    except Exception as e:
        logger.error(f"Erreur get_badges: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/stars/badges/{badge_id}")
async def delete_badge(badge_id: str, current_user: dict = Depends(get_current_user)):
    """Supprimer un badge (superadmin uniquement)"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Seul le super admin peut modifier les badges")
    
    result = await db.badges_stars.delete_one({"id": badge_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Badge non trouvé")
    return {"message": "Badge supprimé"}


@router.get("/stars/public/list")
async def get_stars_public_list(ville: Optional[str] = None, departement: Optional[str] = None):
    """Récupérer la liste des stars pour le badgeage (public - pas d'auth)"""
    try:
        query = {"statut": "actif"}
        if ville:
            query["ville"] = urllib.parse.unquote(ville)
        
        stars = await db.stars.find(query, {"_id": 0}).to_list(2000)
        
        result = []
        for s in stars:
            depts = s.get("departements", [])
            if departement and departement not in depts:
                continue
            result.append({
                "id": s.get("id"),
                "prenom": s.get("prenom", ""),
                "nom": s.get("nom", ""),
                "departements": depts,
                "ville": s.get("ville", "")
            })
        
        return {"stars": result}
    except Exception as e:
        logger.error(f"Erreur get_stars_public_list: {str(e)}")
        return {"stars": []}



# ===================== REMONTEES STARS =====================

class RemonteeStarsCreate(BaseModel):
    nom: str = ""
    prenom: str = ""
    is_anonyme: bool = False
    departement: str = ""
    ville: str
    message: str


@router.post("/stars/remontees")
async def create_remontee_stars(remontee: RemonteeStarsCreate):
    """Créer une remontée/suggestion (public, sans authentification)"""
    from datetime import datetime, timezone
    
    remontee_obj = {
        "id": str(uuid.uuid4()),
        "nom": remontee.nom if not remontee.is_anonyme else "",
        "prenom": remontee.prenom if not remontee.is_anonyme else "",
        "is_anonyme": remontee.is_anonyme,
        "departement": remontee.departement,
        "ville": remontee.ville,
        "message": remontee.message,
        "is_read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.stars_remontees.insert_one(remontee_obj)
    
    return {"id": remontee_obj["id"], "message": "Remontée envoyée avec succès"}


@router.get("/stars/remontees")
async def get_remontees_stars(ville: str = None, current_user: dict = Depends(get_current_user)):
    """Récupérer les remontées - pasteur et super_admin uniquement"""
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    if ville:
        query["ville"] = ville
    
    remontees = await db.stars_remontees.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    
    return remontees


@router.put("/stars/remontees/{remontee_id}/read")
async def mark_remontee_read(remontee_id: str, current_user: dict = Depends(get_current_user)):
    """Marquer une remontée comme lue"""
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.stars_remontees.update_one(
        {"id": remontee_id},
        {"$set": {"is_read": True}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Remontée non trouvée")
    
    return {"message": "Marqué comme lu"}


@router.delete("/stars/remontees/{remontee_id}")
async def delete_remontee(remontee_id: str, current_user: dict = Depends(get_current_user)):
    """Supprimer une remontée"""
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.stars_remontees.delete_one({"id": remontee_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Remontée non trouvée")
    
    return {"message": "Supprimé"}


@router.get("/stars/anniversaires")
async def get_anniversaires():
    """Récupérer les anniversaires à venir (accessible publiquement)"""
    
    today = datetime.now(timezone.utc).date()
    
    # Anniversaires dans les 30 prochains jours
    anniversaires = []
    all_stars = await db.stars.find({}, {"_id": 0}).to_list(1000)
    
    for star in all_stars:
        jour = star.get("jour_naissance")
        mois = star.get("mois_naissance")
        
        if not jour or not mois:
            continue
        
        # Créer une date d'anniversaire pour cette année
        try:
            anniv_date = date(today.year, mois, jour)
        except ValueError:
            continue
        
        # Si l'anniversaire est passé cette année, vérifier l'année prochaine
        if anniv_date < today:
            try:
                anniv_date = date(today.year + 1, mois, jour)
            except ValueError:
                continue
        
        # Calculer les jours jusqu'à l'anniversaire
        days_until = (anniv_date - today).days
        
        
        if 0 <= days_until <= 30:  # 30 jours maximum
            anniversaires.append({
                "prenom": star.get("prenom"),
                "nom": star.get("nom"),
                "ville": star.get("ville", ""),
                "jour": jour,
                "mois": mois,
                "days_until": days_until,
                "date": anniv_date.strftime("%d/%m")
            })
    
    # Trier par jours jusqu'à l'anniversaire
    anniversaires.sort(key=lambda x: x["days_until"])
    
    return anniversaires


@router.put("/stars/{star_id}")
async def update_star(star_id: str, update: StarUpdate, current_user: dict = Depends(get_current_user)):
    """Mettre à jour une star"""
    if current_user["role"] not in ["super_admin", "pasteur", "ministere_stars"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Récupérer les champs non-null
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.stars.update_one(
        {"id": star_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Star not found")
    
    return {"message": "Star mise à jour"}


@router.delete("/stars/{star_id}")
async def delete_star(star_id: str, current_user: dict = Depends(get_current_user)):
    """Supprimer une star"""
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.stars.delete_one({"id": star_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Star not found")
    
    return {"message": "Star supprimée"}


@router.delete("/stars/public/{star_id}")
async def delete_star_public(star_id: str):
    """Supprimer une star (accès public)"""
    result = await db.stars.delete_one({"id": star_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Star non trouvée")
    return {"message": "Star supprimée"}



@router.get("/stars/stats/overview")
async def get_stars_stats(ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Statistiques globales des stars"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {}
    
    # Filtrer par ville si spécifié
    if ville and ville != 'all':
        query["ville"] = ville
    elif current_user["role"] == "responsable_eglise":
        query["ville"] = current_user["city"]
    elif current_user["role"] == "respo_departement":
        query["ville"] = current_user["city"]
    
    all_stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    total = len(all_stars)
    actifs = len([s for s in all_stars if s.get("statut") == "actif"])
    non_actifs = len([s for s in all_stars if s.get("statut") == "non_actif"])
    
    # Compter par département
    dept_counts = {}
    for star in all_stars:
        for dept in star.get("departements", []):
            dept_counts[dept] = dept_counts.get(dept, 0) + 1
    
    return {
        "total": total,
        "actifs": actifs,
        "non_actifs": non_actifs,
        "par_departement": dept_counts
    }



# ========== ENDPOINTS PUBLICS MINISTÈRE DES STARS ==========

@router.get("/stars/public/stats/overview")
async def get_stars_stats_public(ville: Optional[str] = None):
    """Statistiques globales des stars - Accès public"""
    query = {}
    if ville:
        query["ville"] = ville
    
    all_stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    total = len(all_stars)
    actifs = len([s for s in all_stars if s.get("statut") == "actif"])
    non_actifs = len([s for s in all_stars if s.get("statut") == "non_actif"])
    
    # Compter par département
    dept_counts = {}
    for star in all_stars:
        for dept in star.get("departements", []):
            dept_counts[dept] = dept_counts.get(dept, 0) + 1
    
    return {
        "total": total,
        "actifs": actifs,
        "non_actifs": non_actifs,
        "par_departement": dept_counts
    }

@router.get("/stars/public/multi-departements")
async def get_stars_multi_departements_public(ville: Optional[str] = None):
    """Récupérer les stars qui servent dans plusieurs départements - Accès public"""
    query = {}
    if ville:
        query["ville"] = ville
    
    all_stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    # Filtrer ceux qui ont plus d'un département
    multi_dept_stars = [s for s in all_stars if len(s.get("departements", [])) > 1]
    
    return multi_dept_stars



@router.get("/stars/public/departement/{departement}")
async def get_stars_by_departement_public(departement: str, ville: Optional[str] = None):
    """Récupérer les stars d'un département spécifique - Accès public"""
    query = {"departements": departement}
    
    # Filtrer par ville si spécifié
    if ville and ville != 'all':
        query["ville"] = ville
    
    stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    return stars



# ==================== PLANNINGS STARS ====================

class PlanningEntry(BaseModel):
    type_culte: Optional[str] = None  # "Culte 1", "Culte 2", "EJP", "Tous les cultes", "Événements spéciaux"
    role: Optional[str] = None  # Rôle/Service dans le planning
    poles: Optional[List[str]] = []  # Liste de pôles (0 à plusieurs)
    membre_ids: Optional[List[str]] = []  # IDs des membres assignés (sélection multiple)
    membres_noms: Optional[List[str]] = []  # Noms des membres assignés
    # Legacy fields pour rétro-compatibilité
    pole1: Optional[str] = None
    pole2: Optional[str] = None
    membre_id: Optional[str] = None
    membre_nom: Optional[str] = None
    commentaire: Optional[str] = None

class PlanningCreate(BaseModel):
    departement: str
    semaine: int  # 1-52
    annee: int
    entries: List[PlanningEntry]

@router.get("/stars/planning/global")
async def get_global_planning(annee: int, semaine: int, ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Récupérer le planning global de tous les départements pour une semaine donnée"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    plannings = await db.stars_planning.find(
        {"semaine": semaine, "annee": annee},
        {"_id": 0}
    ).to_list(1000)
    result = []
    for planning in plannings:
        departement = planning.get("departement", "")
        for entry in planning.get("entries", []):
            result.append({
                "departement": departement,
                "type_culte": entry.get("type_culte", ""),
                "role": entry.get("role", ""),
                "membres_noms": entry.get("membres_noms", []),
                "commentaire": entry.get("commentaire", "")
            })
    result.sort(key=lambda x: x["departement"])
    return result

@router.get("/stars/planning/{departement}")
async def get_department_plannings(departement: str, annee: Optional[int] = None, current_user: dict = Depends(get_current_user)):
    """Récupérer tous les plannings d'un département (avec filtre année optionnel)"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    query = {"departement": departement}
    if annee:
        query["annee"] = annee
    
    plannings = await db.stars_planning.find(query, {"_id": 0}).to_list(1000)
    
    return plannings

@router.get("/stars/planning/{departement}/{semaine}/{annee}")
async def get_planning(departement: str, semaine: int, annee: int, current_user: dict = Depends(get_current_user)):
    """Récupérer le planning d'une semaine spécifique"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    planning = await db.stars_planning.find_one(
        {"departement": departement, "semaine": semaine, "annee": annee},
        {"_id": 0}
    )
    
    return planning or {"departement": departement, "semaine": semaine, "annee": annee, "entries": []}

@router.post("/stars/planning")
async def create_or_update_planning(planning: PlanningCreate, current_user: dict = Depends(get_current_user)):
    """Créer ou mettre à jour un planning - respo_departement peut modifier"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    planning_data = planning.model_dump()
    planning_data["id"] = f"{planning.departement}_{planning.semaine}_{planning.annee}"
    planning_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    planning_data["updated_by"] = current_user["username"]
    
    await db.stars_planning.update_one(
        {"departement": planning.departement, "semaine": planning.semaine, "annee": planning.annee},
        {"$set": planning_data},
        upsert=True
    )
    
    return {"message": "Planning enregistré"}

@router.delete("/stars/planning/{departement}/{semaine}/{annee}")
async def delete_planning(departement: str, semaine: int, annee: int, current_user: dict = Depends(get_current_user)):
    """Supprimer un planning - respo_departement peut supprimer"""
    if current_user["role"] not in ["super_admin", "pasteur", "respo_departement"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.stars_planning.delete_one(
        {"departement": departement, "semaine": semaine, "annee": annee}
    )
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Planning not found")
    
    return {"message": "Planning supprimé"}


@router.get("/stars/check-conflict")
async def check_star_conflict(
    star_id: str, 
    semaine: int, 
    annee: int, 
    departement: str,
    current_user: dict = Depends(get_current_user)
):
    """Vérifier si une star est déjà programmée dans un autre département pour la même semaine"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Récupérer tous les plannings de cette semaine (sauf le département actuel)
    plannings = await db.stars_planning.find(
        {
            "semaine": semaine, 
            "annee": annee,
            "departement": {"$ne": departement}
        },
        {"_id": 0}
    ).to_list(100)
    
    # Vérifier si la star est dans un autre planning
    for planning in plannings:
        for entry in planning.get("entries", []):
            membre_ids = entry.get("membre_ids", [])
            if star_id in membre_ids:
                return {
                    "has_conflict": True,
                    "conflict_department": planning.get("departement"),
                    "conflict_culte": entry.get("type_culte", "")
                }
    
    return {"has_conflict": False}


@router.get("/stars/service-stats/{semaine}/{annee}")
async def get_stars_service_stats(semaine: int, annee: int, ville: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Récupérer les KPIs des stars en service pour une semaine donnée (tous départements)"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Récupérer tous les plannings de cette semaine
    plannings = await db.stars_planning.find(
        {"semaine": semaine, "annee": annee},
        {"_id": 0}
    ).to_list(1000)
    
    types_culte = ['Culte 1', 'Culte 2', 'EJP', 'Tous les cultes', 'Événements spéciaux']
    kpis_by_type = {t: {"count": 0, "membres": []} for t in types_culte}
    all_membres = set()
    departements_avec_planning = []
    
    for planning in plannings:
        dept = planning.get("departement", "")
        if dept not in departements_avec_planning:
            departements_avec_planning.append(dept)
            
        for entry in planning.get("entries", []):
            type_culte = entry.get("type_culte")
            membres_noms = entry.get("membres_noms", [])
            membre_ids = entry.get("membre_ids", [])
            
            if type_culte and type_culte in kpis_by_type:
                for i, nom in enumerate(membres_noms):
                    if nom not in kpis_by_type[type_culte]["membres"]:
                        kpis_by_type[type_culte]["membres"].append(nom)
                        kpis_by_type[type_culte]["count"] += 1
                    
                    # Ajouter à la liste globale des membres
                    all_membres.add(nom)
    
    return {
        "semaine": semaine,
        "annee": annee,
        "total_stars_en_service": len(all_membres),
        "par_type_culte": {k: {"count": v["count"], "membres": v["membres"]} for k, v in kpis_by_type.items()},
        "departements_avec_planning": departements_avec_planning,
        "membres_en_service": list(all_membres)
    }


@router.get("/stars/service-overview/{annee}")
async def get_stars_service_overview(annee: int, current_user: dict = Depends(get_current_user)):
    """Récupérer un aperçu des stats de service pour toutes les semaines d'une année"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "ministere_stars", "respo_departement", "star"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Récupérer tous les plannings de l'année
    plannings = await db.stars_planning.find(
        {"annee": annee},
        {"_id": 0}
    ).to_list(5000)
    
    # Regrouper par semaine
    weeks_data = {}
    for planning in plannings:
        semaine = planning.get("semaine")
        if semaine not in weeks_data:
            weeks_data[semaine] = {"membres": set(), "departements": set()}
        
        weeks_data[semaine]["departements"].add(planning.get("departement", ""))
        
        for entry in planning.get("entries", []):
            for nom in entry.get("membres_noms", []):
                weeks_data[semaine]["membres"].add(nom)
    
    # Créer le résumé
    result = []
    for week in range(1, 53):
        data = weeks_data.get(week, {"membres": set(), "departements": set()})
        result.append({
            "semaine": week,
            "total_stars_en_service": len(data["membres"]),
            "nb_departements": len(data["departements"]),
            "has_planning": week in weeks_data
        })
    
    return result



# ==================== PLANNING GLOBAL ET DEPARTEMENTS PERSONNALISES ====================

@router.get("/stars/agenda/global")
async def get_global_agenda(annee: int, mois: int, ville: Optional[str] = None):
    """Récupérer l'agenda global de tous les départements pour un mois donné (temps de prière + activités)"""
    
    # Liste des départements de base
    departements_base = [
        'MLA', 'Accueil', 'Soins pastoraux', 'Régie', 'Sono', 'Sainte cène',
        'Impact junior', 'Navette', 'Prière', 'Protocole', 'Sécurité',
        'Communication', 'Coordination', 'Bergeries', 'Formation', 'Finance',
        'Ministère des femmes (bureau)', 'Ministère des hommes (bureau)',
        'Impact santé', 'Évènementiel/Restauration', 'Modération',
        'EJP-Prière - Intercession', 'EJP-Coordination', 'EJP-MLA', 'EJP-Sono',
        'EJP-Modération', 'EJP-COM', 'EJP-Accueil', 'EJP-Communion Fraternelle'
    ]
    
    # Ajouter les départements personnalisés
    custom_depts = await db.stars_departements_custom.find({}, {"_id": 0}).to_list(100)
    all_departements = departements_base + [d.get("nom") for d in custom_depts if d.get("nom")]
    
    result = []
    
    # Calculer les dates du mois
    import calendar
    _, days_in_month = calendar.monthrange(annee, mois)
    date_debut = f"{annee}-{mois:02d}-01"
    date_fin = f"{annee}-{mois:02d}-{days_in_month:02d}"
    
    jours_semaine = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
    mois_noms = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 
                 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
    
    for dept in all_departements:
        dept_data = {
            "departement": dept,
            "temps_priere": None,
            "activites": []
        }
        
        # Récupérer le temps de prière du département
        priere_config = await db.stars_agenda_priere.find_one(
            {"departement": dept},
            {"_id": 0}
        )
        if priere_config:
            dept_data["temps_priere"] = {
                "jour": priere_config.get("jour", ""),
                "heure": priere_config.get("heure", ""),
                "frequence": priere_config.get("frequence", "hebdomadaire")
            }
        
        # Récupérer les activités du mois depuis stars_planning
        # Chercher avec annee en int et string pour compatibilité
        activites_query = {
            "departement": dept,
            "$or": [{"annee": annee}, {"annee": str(annee)}]
        }
        plannings = await db.stars_planning.find(activites_query, {"_id": 0}).to_list(100)
        
        # Aussi chercher dans star_agendas
        agendas_query = {
            "departement": dept,
            "date": {"$regex": f"^{annee}-{mois:02d}"}
        }
        agendas = await db.star_agendas.find(agendas_query, {"_id": 0}).to_list(100)
        
        for planning in plannings:
            for entry in planning.get("entries", []):
                entry_date = entry.get("date", "")
                # Vérifier si l'entrée est dans le mois demandé
                if entry_date and entry_date.startswith(f"{annee}-{mois:02d}"):
                    date_formatted = ""
                    try:
                        date_obj = datetime.strptime(entry_date, "%Y-%m-%d")
                        jour_semaine = jours_semaine[date_obj.weekday()]
                        date_formatted = f"{jour_semaine} {date_obj.day} {mois_noms[date_obj.month - 1]}"
                    except Exception:
                        date_formatted = entry_date
                    
                    dept_data["activites"].append({
                        "titre": entry.get("titre", "Activité"),
                        "date": entry_date,
                        "date_formatted": date_formatted,
                        "heure": entry.get("heure", ""),
                        "description": entry.get("description", ""),
                        "statut": entry.get("statut", "Planifié")
                    })
        
        # Aussi ajouter les activités depuis star_agendas
        for agenda in agendas:
            agenda_date = agenda.get("date", "")
            date_formatted = ""
            if agenda_date:
                try:
                    date_obj = datetime.strptime(agenda_date, "%Y-%m-%d")
                    jour_semaine = jours_semaine[date_obj.weekday()]
                    date_formatted = f"{jour_semaine} {date_obj.day} {mois_noms[date_obj.month - 1]}"
                except Exception:
                    date_formatted = agenda_date
            
            dept_data["activites"].append({
                "titre": agenda.get("titre", agenda.get("activite", "Activité")),
                "date": agenda_date,
                "date_formatted": date_formatted,
                "heure": agenda.get("heure", ""),
                "description": agenda.get("description", ""),
                "statut": agenda.get("statut", "Planifié")
            })
        
        # Trier les activités par date
        dept_data["activites"].sort(key=lambda x: x.get("date", ""))
        
        # N'ajouter que si le département a des données
        if dept_data["temps_priere"] or dept_data["activites"]:
            result.append(dept_data)
    
    # Trier par département
    result.sort(key=lambda x: x["departement"])
    
    return result


@router.get("/stars/departements-custom")
async def get_custom_departements(current_user: dict = Depends(get_current_user)):
    """Récupérer les départements personnalisés (authentifié)"""
    if current_user["role"] not in ["super_admin", "pasteur", "responsable_eglise", "respo_departement"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    departements = await db.stars_departements_custom.find({}, {"_id": 0}).to_list(100)
    return departements


@router.get("/stars/departements-custom-public")
async def get_custom_departements_public():
    """Récupérer les départements personnalisés (accès public)"""
    departements = await db.stars_departements_custom.find({}, {"_id": 0}).to_list(100)
    return departements


@router.post("/stars/departements-custom")
async def create_custom_departement(data: dict = Body(...), current_user: dict = Depends(get_current_user)):
    """Créer un nouveau département personnalisé (authentifié)"""
    if current_user["role"] not in ["super_admin", "pasteur"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    
    nom = data.get("nom", "").strip() if data else ""
    if not nom:
        raise HTTPException(status_code=400, detail="Le nom du département est requis")
    
    # Vérifier si le département existe déjà
    existing = await db.stars_departements_custom.find_one({"nom": nom})
    if existing:
        raise HTTPException(status_code=400, detail="Ce département existe déjà")
    
    await db.stars_departements_custom.insert_one({
        "nom": nom,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": current_user.get("username")
    })
    
    return {"message": "Département créé", "nom": nom}


@router.post("/stars/departements-custom-public")
async def create_custom_departement_public(data: dict = Body(...)):
    """Créer un nouveau département personnalisé (accès public)"""
    nom = data.get("nom", "").strip() if data else ""
    if not nom:
        raise HTTPException(status_code=400, detail="Le nom du département est requis")
    
    # Vérifier si le département existe déjà
    existing = await db.stars_departements_custom.find_one({"nom": nom})
    if existing:
        raise HTTPException(status_code=400, detail="Ce département existe déjà")
    
    await db.stars_departements_custom.insert_one({
        "nom": nom,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": "public"
    })
    
    return {"message": "Département créé", "nom": nom}


@router.put("/stars/planning-public/{departement}/{semaine}/{annee}")
async def update_planning_public(departement: str, semaine: int, annee: int, planning_data: dict):
    """Mettre à jour un planning de manière publique (sans authentification)"""
    # Validation basique
    entries = planning_data.get("entries", [])
    if not isinstance(entries, list):
        raise HTTPException(status_code=400, detail="Entrées invalides")
    
    await db.stars_planning.update_one(
        {"departement": departement, "semaine": semaine, "annee": annee},
        {"$set": {
            "departement": departement,
            "semaine": semaine,
            "annee": annee,
            "entries": entries,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    
    return {"message": "Planning mis à jour"}



# ========== ENDPOINTS PUBLICS - MINISTÈRE DES STARS ==========

@router.get("/stars/public/stats")
async def get_stars_public_stats(ville: Optional[str] = None):
    """Récupérer les statistiques des Stars - Accès public"""
    query = {}
    if ville:
        query["ville"] = ville
    
    # Total
    total = await db.stars.count_documents(query)
    
    # Actifs (minuscule pour correspondre aux données)
    query_actifs = {**query, "statut": "actif"}
    actifs = await db.stars.count_documents(query_actifs)
    
    # Non actifs
    query_non_actifs = {**query, "statut": "non_actif"}
    non_actifs = await db.stars.count_documents(query_non_actifs)
    
    # Par département
    pipeline = [
        {"$match": query},
        {"$unwind": "$departements"},
        {"$group": {"_id": "$departements", "count": {"$sum": 1}}}
    ]
    dept_counts_cursor = db.stars.aggregate(pipeline)
    dept_counts = {}
    async for doc in dept_counts_cursor:
        dept_counts[doc["_id"]] = doc["count"]
    
    return {
        "total": total,
        "actifs": actifs,
        "non_actifs": non_actifs,
        "par_departement": dept_counts
    }

@router.get("/stars/public/multi-departements")
async def get_stars_public_multi_departements(ville: Optional[str] = None):
    """Récupérer les stars servant dans plusieurs départements - Accès public"""
    query = {}
    if ville:
        query["ville"] = ville
    
    # Trouver les stars avec plus d'un département
    stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    multi_dept_stars = [
        {
            "prenom": s.get("prenom", ""),
            "nom": s.get("nom", ""),
            "departements": s.get("departements", [])
        }
        for s in stars
        if len(s.get("departements", [])) > 1
    ]
    
    # Trier par nombre de départements
    multi_dept_stars.sort(key=lambda x: len(x["departements"]), reverse=True)
    
    return multi_dept_stars


@router.get("/stars/public/list")
async def get_stars_public_list_v2(ville: Optional[str] = None, statut: Optional[str] = None):
    """Récupérer la liste des stars - Accès public"""
    query = {}
    if ville:
        query["ville"] = ville
    if statut:
        query["statut"] = statut
    
    stars = await db.stars.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for s in stars:
        result.append({
            "id": s.get("id"),
            "prenom": s.get("prenom"),
            "nom": s.get("nom"),
            "departements": s.get("departements", []),
            "statut": s.get("statut", "actif"),
            "ville": s.get("ville")
        })
    
    return result



# ========== ENDPOINTS PUBLICS - BERGERS ÉGLISE ==========

@router.get("/bergers-eglise/public/stats")
async def get_bergers_eglise_public_stats(ville: Optional[str] = None):
    """Récupérer les statistiques globales pour un Berger d'Église - Accès public"""
    query = {}
    if ville:
        query = {"city": ville}
    
    # Total nouveaux arrivants (cette année)
    current_year = datetime.now().year
    visitors_query = {**query, "tracking_stopped": {"$ne": True}}
    total_visitors = await db.visitors.count_documents(visitors_query)
    
    # Total Familles d'Impact
    fi_query = {"ville": ville} if ville else {}
    total_fi = await db.familles_impact.count_documents(fi_query)
    
    # Total Stars
    stars_query = {"ville": ville} if ville else {}
    total_stars = await db.stars.count_documents(stars_query)
    
    # Total évangélisés (via bergerie contacts)
    evangelises_query = {"ville": ville, "type_contact": "Evangelisation"} if ville else {"type_contact": "Evangelisation"}
    total_evangelises = await db.bergerie_contacts.count_documents(evangelises_query)
    
    return {
        "total_visitors": total_visitors,
        "total_fi": total_fi,
        "total_stars": total_stars,
        "total_evangelises": total_evangelises
    }

@router.get("/public/bergerie/list/{ville}")
async def get_public_bergerie_list(ville: str):
    """Récupérer la liste des bergeries pour une ville - Accès public"""
    month_names = {
        '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
        '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
        '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
    }
    
    bergeries = []
    
    for month_num, month_name in month_names.items():
        # Compter les visiteurs pour cette bergerie
        visitors_count = await db.visitors.count_documents({
            "city": ville,
            "assigned_month": {"$regex": f"-{month_num}$"},
            "tracking_stopped": {"$ne": True}
        })
        
        bergeries.append({
            "month": month_num,
            "name": f"Bergerie {month_name}",
            "count": visitors_count
        })
    
    return bergeries



# ==================== AGENDA ANNUEL DES DÉPARTEMENTS ====================

@router.post("/stars/agenda-priere")
async def save_priere_config(data: dict):
    """Sauvegarder/Mettre à jour la configuration du temps de prière d'un département"""
    departement = data.get("departement")
    semestre = data.get("semestre", "1")
    annee = data.get("annee", datetime.now().year)
    ville = data.get("ville")
    
    # Supprimer l'ancienne config si elle existe
    await db.star_agendas.delete_many({
        "departement": departement,
        "type": "temps_priere_config",
        "semestre": semestre,
        "annee": annee
    })
    
    # Créer la nouvelle config
    entry_id = str(uuid.uuid4())
    entry_data = {
        "id": entry_id,
        "departement": departement,
        "type": "temps_priere_config",
        "jour": data.get("jour"),
        "heure": data.get("heure"),
        "isRecurrent": data.get("isRecurrent", False),
        "frequence": data.get("frequence"),
        "semestre": semestre,
        "annee": annee,
        "ville": ville,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.star_agendas.insert_one(entry_data)
    return {"id": entry_id, "message": "Configuration temps de prière enregistrée"}


@router.post("/stars/agenda-public")
async def create_agenda_entry_public(data: dict):
    """Créer une entrée dans l'agenda (accès public via formulaire)"""
    entry_id = str(uuid.uuid4())
    
    entry_data = {
        "id": entry_id,
        "departement": data.get("departement"),
        "date": data.get("date"),
        "type": data.get("type", "autre"),
        "titre": data.get("titre"),
        "description": data.get("description", ""),
        "statut": data.get("statut", "planifie"),
        "semestre": data.get("semestre", "1"),
        "annee": data.get("annee", datetime.now().year),
        "ville": data.get("ville"),
        "heure": data.get("heure"),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": "public_form"
    }
    
    await db.star_agendas.insert_one(entry_data)
    return {"id": entry_id, "message": "Entrée ajoutée à l'agenda"}


@router.get("/stars/agenda/{departement}")
async def get_agenda_departement(departement: str, semestre: str = "1", annee: int = 2025, ville: Optional[str] = None):
    """Récupérer l'agenda d'un département"""
    query = {
        "departement": departement,
        "semestre": semestre,
        "annee": annee
    }
    if ville:
        query["ville"] = ville
    
    entries = await db.star_agendas.find(query, {"_id": 0}).sort("date", 1).to_list(500)
    return entries


@router.post("/stars/agenda/{departement}")
async def create_agenda_entry(departement: str, data: dict, current_user: dict = Depends(get_current_user)):
    """Créer une entrée dans l'agenda d'un département (authentifié)"""
    entry_id = str(uuid.uuid4())
    
    entry_data = {
        "id": entry_id,
        "departement": departement,
        "date": data.get("date"),
        "type": data.get("type", "autre"),
        "titre": data.get("titre"),
        "description": data.get("description", ""),
        "statut": data.get("statut", "planifie"),
        "semestre": data.get("semestre", "1"),
        "annee": data.get("annee", datetime.now().year),
        "ville": data.get("ville"),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": current_user["username"]
    }
    
    await db.star_agendas.insert_one(entry_data)
    return {"id": entry_id, "message": "Entrée ajoutée à l'agenda"}


@router.put("/stars/agenda/entry/{entry_id}/statut")
async def update_agenda_statut(entry_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    """Mettre à jour le statut d'une entrée d'agenda (authentifié)"""
    await db.star_agendas.update_one(
        {"id": entry_id},
        {"$set": {
            "statut": data.get("statut"),
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": current_user["username"]
        }}
    )
    return {"message": "Statut mis à jour"}


@router.put("/stars/agenda-public/entry/{entry_id}/statut")
async def update_agenda_statut_public(entry_id: str, data: dict):
    """Mettre à jour le statut d'une entrée d'agenda (public)"""
    await db.star_agendas.update_one(
        {"id": entry_id},
        {"$set": {
            "statut": data.get("statut"),
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": "public_user"
        }}
    )
    return {"message": "Statut mis à jour"}


@router.delete("/stars/agenda/entry/{entry_id}")
async def delete_agenda_entry(entry_id: str, current_user: dict = Depends(get_current_user)):
    """Supprimer une entrée d'agenda"""
    await db.star_agendas.delete_one({"id": entry_id})
    return {"message": "Entrée supprimée"}


@router.get("/planning/check-conflicts")
async def check_planning_conflicts(ville: str, date: str, current_user: dict = Depends(get_current_user)):
    """Vérifier les conflits avec les agendas des départements pour une date donnée"""
    try:
        # Chercher dans les agendas des départements pour cette ville et cette date
        conflicts = await db.star_agendas.find(
            {
                "ville": ville,
                "date": date
            },
            {"_id": 0}
        ).to_list(100)
        
        return {
            "has_conflicts": len(conflicts) > 0,
            "conflicts": [
                {
                    "departement": c.get("departement"),
                    "titre": c.get("titre"),
                    "heure": c.get("heure"),
                    "type": c.get("type"),
                    "date": c.get("date")
                }
                for c in conflicts
            ]
        }
    except Exception as e:
        logger.error(f"Erreur check-conflicts: {str(e)}")
        return {"has_conflicts": False, "conflicts": []}




# ==================== AGENDA PRESENCES ====================

@router.post("/stars/agenda-presences")
async def save_agenda_presence(data: dict):
    """Enregistrer les présences pour un programme d'agenda (prière ou activité)"""
    try:
        departement = data.get("departement")
        programme_type = data.get("programme_type")  # 'priere' ou 'activite'
        programme_label = data.get("programme_label", "")
        date = data.get("date")
        present_ids = data.get("present_member_ids", [])
        commentaire = data.get("commentaire", "")
        ville = data.get("ville")
        
        if not departement or not date:
            raise HTTPException(status_code=400, detail="departement et date requis")
        
        doc_id = f"{departement}_{programme_type}_{date}"
        
        existing = await db.agenda_presences.find_one({"doc_id": doc_id})
        
        update_data = {
            "doc_id": doc_id,
            "departement": departement,
            "programme_type": programme_type,
            "programme_label": programme_label,
            "date": date,
            "present_member_ids": present_ids,
            "commentaire": commentaire,
            "ville": ville,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        if existing:
            await db.agenda_presences.update_one(
                {"doc_id": doc_id},
                {"$set": update_data}
            )
        else:
            update_data["id"] = str(uuid4())
            update_data["created_at"] = datetime.now(timezone.utc).isoformat()
            await db.agenda_presences.insert_one(update_data)
        
        return {"message": "Présences enregistrées", "count": len(present_ids)}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur save_agenda_presence: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stars/agenda-presences/{departement}")
async def get_agenda_presences(departement: str, programme_type: Optional[str] = None):
    """Récupérer l'historique des présences d'un département"""
    try:
        decoded = urllib.parse.unquote(departement)
        query = {"departement": decoded}
        if programme_type:
            query["programme_type"] = programme_type
        
        presences = await db.agenda_presences.find(query, {"_id": 0}).sort("date", -1).to_list(500)
        return {"presences": presences}
    except Exception as e:
        logger.error(f"Erreur get_agenda_presences: {str(e)}")
        return {"presences": []}


@router.get("/stars/planning-public/{departement}")
async def get_department_plannings_public(departement: str, annee: Optional[int] = None):
    """Récupérer les plannings d'un département (accès public en lecture)"""
    try:
        decoded = urllib.parse.unquote(departement)
        query = {"departement": decoded}
        if annee:
            query["annee"] = annee
        plannings = await db.stars_planning.find(query, {"_id": 0}).to_list(1000)
        return plannings
    except Exception as e:
        logger.error(f"Erreur get_plannings_public: {str(e)}")
        return []
