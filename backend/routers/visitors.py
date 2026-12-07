"""Visitor routes + KPI + Presence"""
from fastapi import APIRouter, HTTPException, Depends, status, Body, Request, Header, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from utils.database import db
from utils.auth import get_current_user, is_super_admin, is_superviseur, hash_password, verify_password, create_access_token, security
import uuid
from uuid import uuid4
import urllib.parse
import logging

logger = logging.getLogger(__name__)
from models.schemas import CommentAdd, CommentEntry, FormationUpdate, KPIDiscipolatEntry, PresenceAdd, PresenceEntry, StopTracking, Visitor, VisitorCreate, VisitorUpdate
from utils.helpers import get_discipolat_level, calculate_kpi_score, KPI_WEIGHTS

router = APIRouter()

# ==================== VISITOR ROUTES ====================

@router.post("/visitors")
async def create_visitor(visitor_data: VisitorCreate, current_user: dict = Depends(get_current_user)):
    # Restrict accueil role from creating visitors (read-only)
    if current_user["role"] == "accueil":
        raise HTTPException(status_code=403, detail="Accueil role is read-only, cannot create visitors")
    
    # Only superviseur_promos, responsable_promo, referent, super_admin, pasteur can create
    
    # Promo is always the month of the visit date
    try:
        assigned_month = datetime.fromisoformat(visitor_data.visit_date).strftime("%Y-%m")
    except Exception:
        assigned_month = datetime.now(timezone.utc).strftime("%Y-%m")
    
    visitor = Visitor(**visitor_data.model_dump(), assigned_month=assigned_month)
    doc = visitor.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.visitors.insert_one(doc)
    return {"message": "Visitor created successfully", "id": visitor.id}

@router.post("/visitors/public")
async def create_visitor_public(visitor_data: VisitorCreate):
    """Créer un visiteur - Public (pour les bergeries)"""
    # Calculate assigned_month
    try:
        visit_dt = datetime.fromisoformat(visitor_data.visit_date)
        assigned_month = visit_dt.strftime("%Y-%m")
    except Exception:
        assigned_month = datetime.now(timezone.utc).strftime("%Y-%m")
    
    visitor = Visitor(**visitor_data.model_dump(), assigned_month=assigned_month)
    doc = visitor.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.visitors.insert_one(doc)
    return {"message": "Visitor created successfully", "id": visitor.id}

# PUBLIC VISITOR ENDPOINTS - Pour les bergeries publiques
@router.get("/visitors/public/{visitor_id}")
async def get_visitor_public(visitor_id: str):
    """Récupérer un visiteur - Public"""
    visitor = await db.visitors.find_one({"id": visitor_id}, {"_id": 0})
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    return visitor

@router.put("/visitors/public/{visitor_id}")
async def update_visitor_public(visitor_id: str, update_data: dict):
    """Mettre à jour un visiteur - Public"""
    # Remove protected fields
    protected = ['id', 'created_at', 'assigned_month']
    for field in protected:
        update_data.pop(field, None)
    
    result = await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": update_data}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Visitor not found")
    return {"message": "Visitor updated successfully"}

@router.delete("/visitors/public/{visitor_id}")
async def delete_visitor_public(visitor_id: str):
    """Supprimer un visiteur - Public"""
    result = await db.visitors.delete_one({"id": visitor_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Visitor not found")
    return {"message": "Visitor deleted successfully"}

@router.post("/visitors/public/{visitor_id}/comment")
async def add_visitor_comment_public(visitor_id: str, comment_data: dict):
    """Ajouter un commentaire - Public"""
    comment = {
        "text": comment_data.get("text", ""),
        "date": datetime.now(timezone.utc).isoformat(),
        "author": "Public"
    }
    
    result = await db.visitors.update_one(
        {"id": visitor_id},
        {"$push": {"comments": comment}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Visitor not found")
    return {"message": "Comment added successfully"}

@router.post("/visitors/public/{visitor_id}/formation")
async def update_visitor_formation_public(visitor_id: str, formation_data: dict):
    """Mettre à jour une formation - Public"""
    formation_type = formation_data.get("formation_type")
    value = formation_data.get("value", False)
    
    if formation_type not in ["formation_pcnc", "formation_au_coeur_bible", "formation_star"]:
        raise HTTPException(status_code=400, detail="Invalid formation type")
    
    result = await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": {formation_type: value}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Visitor not found")
    return {"message": "Formation updated successfully"}

@router.post("/visitors/public/{visitor_id}/stop")
async def stop_visitor_tracking_public(visitor_id: str, stop_data: dict):
    """Arrêter le suivi d'un visiteur - Public"""
    reason = stop_data.get("reason", "")
    
    result = await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": {
            "tracking_stopped": True,
            "tracking_stopped_reason": reason,
            "tracking_stopped_date": datetime.now(timezone.utc).isoformat()
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Visitor not found")
    return {"message": "Tracking stopped successfully"}

@router.post("/visitors/bulk-ancien")
async def create_bulk_ancien_visitors(visitors_data: List[VisitorCreate], current_user: dict = Depends(get_current_user)):
    # Only superviseur_promos, responsable_promo, referent, super_admin, pasteur can create
    
    if len(visitors_data) > 40:
        raise HTTPException(status_code=400, detail="Maximum 40 visitors can be added at once")
    
    # For bergers, determine their assigned_month once
    berger_assigned_month = None
    if current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        user_assigned_month = current_user.get("assigned_month")
        if user_assigned_month:
            berger_assigned_month = user_assigned_month.split(',')[0].strip()
            if "-" not in berger_assigned_month:
                current_year = datetime.now(timezone.utc).year
                berger_assigned_month = f"{current_year}-{berger_assigned_month.zfill(2)}"
    
    created_ids = []
    for visitor_data in visitors_data:
        # Calculate assigned_month - use berger's month if available
        if berger_assigned_month:
            assigned_month = berger_assigned_month
        else:
            try:
                visit_dt = datetime.fromisoformat(visitor_data.visit_date)
                assigned_month = visit_dt.strftime("%Y-%m")
            except Exception:
                assigned_month = datetime.now(timezone.utc).strftime("%Y-%m")
        
        # Force is_ancien to True
        visitor_dict = visitor_data.model_dump()
        visitor_dict['is_ancien'] = True
        
        visitor = Visitor(**visitor_dict, assigned_month=assigned_month)
        doc = visitor.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        
        await db.visitors.insert_one(doc)
        created_ids.append(visitor.id)
    
    return {"message": f"{len(created_ids)} anciens visiteurs créés avec succès", "ids": created_ids}

@router.get("/visitors")
async def get_visitors(
    include_stopped: bool = False,
    impersonate_user_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    try:
        # Support impersonation - SuperAdmin/Pasteur can view as another user
        target_user = current_user
        if impersonate_user_id and current_user["role"] in ["pasteur", "super_admin"]:
            impersonate_user = await db.users.find_one({"id": impersonate_user_id}, {"_id": 0})
            if impersonate_user:
                target_user = impersonate_user
                logger.info(f"Impersonating user {impersonate_user.get('username')} with role {impersonate_user.get('role')}")
        
        # Super Admin and Pasteur can see all cities (unless impersonating)
        if target_user["role"] in ["super_admin", "pasteur"]:
            query = {}
        else:
            query = {
                "city": target_user["city"]
            }
        
        # Include or exclude stopped visitors
        if not include_stopped:
            query["tracking_stopped"] = {"$ne": True}  # Changed to $ne True to handle missing field
        
        # Filter by role and permissions
        # Both referent and responsable_promo should see all visitors from their assigned month regardless of year
        if target_user["role"] in ["referent", "responsable_promo", "promotions", "berger"]:
            # Check if referent/responsable has permission to view all months
            permissions = target_user.get("permissions") or {}
            if not permissions.get("can_view_all_months", False):
                # Extract month from their assigned_month and match all years
                user_assigned_month = target_user.get("assigned_month")
                if user_assigned_month:
                    # Support multiple months separated by commas (e.g., "2024-08,2025-08,2026-08")
                    months_list = [m.strip() for m in user_assigned_month.split(',')]
                    
                    # Extract unique month numbers (MM) from the list
                    unique_month_nums = set()
                    for month in months_list:
                        if "-" in month:
                            month_num = month.split("-")[-1]
                        else:
                            month_num = month
                        unique_month_nums.add(month_num)
                    
                    # Build regex to match any year with these months
                    # Example: "-09$" matches "2024-09", "2025-09", etc.
                    if len(unique_month_nums) > 1:
                        regex_parts = [f"-{mn}$" for mn in unique_month_nums]
                        query["assigned_month"] = {"$regex": "|".join(regex_parts)}
                    else:
                        month_num = list(unique_month_nums)[0]
                        query["assigned_month"] = {"$regex": f"-{month_num}$"}
                    
                    logger.info(f"Berger filter - months: {unique_month_nums}, regex: {query.get('assigned_month')}")
        
        # superviseur_promos sees ALL visitors from their city (no month filter)
        
        # Exclure les visiteurs supprimés (sauf pour super_admin qui peut les voir avec endpoint dédié)
        query["deleted"] = {"$ne": True}
        
        logger.info(f"Visitors query for user {target_user.get('username')} (role: {target_user.get('role')}): {query}")
        
        visitors = await db.visitors.find(query, {"_id": 0}).to_list(10000)
        
        logger.info(f"Found {len(visitors)} visitors for user {target_user.get('username')}")
        
        # For "accueil" role, return all visitor info for consultation and PDF export
        if target_user["role"] == "accueil":
            return [{
                "id": v["id"], 
                "firstname": v.get("firstname", ""),
                "lastname": v.get("lastname", ""),
                "phone": v.get("phone", ""),
                "email": v.get("email", ""),
                "age": v.get("age", ""),
                "arrival_channel": v.get("arrival_channel", ""),
                "visit_date": v.get("visit_date", ""),
                "types": v.get("types", []),
                "city": v.get("city", ""),
                "ejp": v.get("ejp", False),
                "comment": v.get("comment", "") or v.get("comments", ""),
                "assigned_month": v.get("assigned_month", ""),
                "created_at": v.get("created_at", "")  # Date/heure de remplissage du formulaire
            } for v in visitors]
        
        return visitors
        
    except Exception as e:
        logger.error(f"Error in get_visitors: {str(e)}")
        logger.error(f"User: {current_user.get('username')}, Role: {current_user.get('role')}")
        raise HTTPException(status_code=500, detail=f"Erreur lors du chargement des visiteurs: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Erreur lors du chargement des visiteurs: {str(e)}")

@router.get("/visitors/stopped")
async def get_stopped_visitors(
    impersonate_user_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    # Admin, pasteur, responsable_eglise, superviseur_promos can see stopped visitors
    
    # Support impersonation
    target_user = current_user
    if impersonate_user_id and current_user["role"] in ["pasteur", "super_admin"]:
        impersonate_user = await db.users.find_one({"id": impersonate_user_id}, {"_id": 0})
        if impersonate_user:
            target_user = impersonate_user
    
    # Pour responsable_eglise, filtrer par leur ville
    if target_user["role"] == "responsable_eglise":
        query = {
            "city": target_user["city"],
            "tracking_stopped": True
        }
    elif target_user["role"] in ["referent", "responsable_promo", "promotions", "berger"]:
        # Pour berger/referent, filtrer par mois assigné
        query = {
            "city": target_user["city"],
            "tracking_stopped": True
        }
        user_assigned_month = target_user.get("assigned_month")
        if user_assigned_month:
            months_list = [m.strip() for m in user_assigned_month.split(',')]
            if len(months_list) > 1:
                month_parts = [f"-{m.split('-')[-1]}$" for m in months_list]
                query["assigned_month"] = {"$regex": "|".join(month_parts)}
            else:
                month_part = user_assigned_month.split("-")[-1] if "-" in user_assigned_month else user_assigned_month
                query["assigned_month"] = {"$regex": f"-{month_part}$"}
    else:
        # Super admin et pasteur voient toutes les villes (pas de filtre)
        query = {
            "tracking_stopped": True
        }
    
    visitors = await db.visitors.find(query, {"_id": 0}).to_list(10000)
    return visitors

@router.get("/visitors/{visitor_id}")
async def get_visitor(visitor_id: str, current_user: dict = Depends(get_current_user)):
    # Super admin and pasteur can view visitors from all cities
    if current_user["role"] in ["super_admin", "pasteur"]:
        visitor = await db.visitors.find_one({"id": visitor_id}, {"_id": 0})
    else:
        visitor = await db.visitors.find_one({"id": visitor_id, "city": current_user["city"]}, {"_id": 0})
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Check permissions for referent and responsable_promo
    if current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        permissions = current_user.get("permissions") or {}
        if not permissions.get("can_view_all_months", False):
            # Check if visitor's month matches user's month(s) (regardless of year)
            user_assigned = current_user.get("assigned_month", "")
            if user_assigned:
                # Support multiple months separated by commas
                user_months_list = [m.strip() for m in user_assigned.split(',')]
                visitor_month = visitor.get("assigned_month", "")
                # Check if visitor's month matches any of user's assigned months
                allowed = False
                for um in user_months_list:
                    user_month_part = um.split("-")[-1] if "-" in um else um
                    visitor_month_part = visitor_month.split("-")[-1] if "-" in visitor_month else visitor_month
                    if user_month_part == visitor_month_part:
                        allowed = True
                        break
                if not allowed:
                    raise HTTPException(status_code=403, detail="Access denied")
    
    # Accueil can't see details (consultation only)
    if current_user["role"] == "accueil":
        raise HTTPException(status_code=403, detail="Access denied")
    
    return visitor

@router.put("/visitors/{visitor_id}")
async def update_visitor(visitor_id: str, update_data: VisitorUpdate, current_user: dict = Depends(get_current_user)):
    # Allow all logged-in users to update visitors based on their role
    
    # Super admin et pasteur peuvent modifier tous les visiteurs
    if current_user["role"] in ["super_admin", "pasteur"]:
        visitor = await db.visitors.find_one({"id": visitor_id})
    else:
        visitor = await db.visitors.find_one({"id": visitor_id, "city": current_user["city"]})
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Update only provided fields
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    # La promo suit la date d'arrivée (règle métier : assigned_month = AAAA-MM de visit_date)
    if update_dict.get("visit_date"):
        update_dict["assigned_month"] = update_dict["visit_date"][:7]
    
    if update_dict:
        await db.visitors.update_one({"id": visitor_id}, {"$set": update_dict})
    
    return {"message": "Visitor updated successfully"}

@router.get("/visitors/deleted/all")
async def get_deleted_visitors(current_user: dict = Depends(get_current_user)):
    """Get all deleted visitors (super_admin only)"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Only super_admin can view deleted visitors")
    
    deleted_visitors = await db.visitors.find(
        {"deleted": True}, 
        {"_id": 0}
    ).to_list(10000)
    
    return deleted_visitors

@router.delete("/visitors/{visitor_id}")
async def delete_visitor(visitor_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a visitor (soft delete - mark as deleted)"""
    query = {"id": visitor_id} if current_user["role"] in ["super_admin", "pasteur"] else {"id": visitor_id, "city": current_user["city"]}
    visitor = await db.visitors.find_one(query)
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Check permissions based on role
    
    # Les responsables de promo peuvent supprimer tous leurs visiteurs
    # Pas de restriction supplémentaire pour eux
    
    # Soft delete: marquer comme supprimé au lieu de supprimer physiquement
    await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": {
            "deleted": True,
            "deleted_at": datetime.now(timezone.utc).isoformat(),
            "deleted_by": current_user["username"]
        }}
    )
    return {"message": "Visitor deleted successfully"}

@router.post("/visitors/{visitor_id}/comment")
async def add_comment(visitor_id: str, comment: CommentAdd, current_user: dict = Depends(get_current_user)):
    visitor = await db.visitors.find_one({"id": visitor_id, "city": current_user["city"]})
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Check permissions for referents/responsables
    if current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        permissions = current_user.get("permissions") or {}
        if not permissions.get("can_add_comments", True):
            raise HTTPException(status_code=403, detail="Permission denied: cannot add comments")
    
    comment_entry = CommentEntry(
        author=current_user["username"],
        text=comment.text
    )
    
    await db.visitors.update_one(
        {"id": visitor_id},
        {"$push": {"comments": comment_entry.model_dump()}}
    )
    
    return {"message": "Comment added successfully"}



@router.post("/visitors/{visitor_id}/kpi")
async def save_kpi_discipolat(visitor_id: str, kpi: KPIDiscipolatEntry):
    """Enregistrer les KPIs Discipolat pour un visiteur pour un mois donné (PUBLIC)"""
    # Vérifier que le visiteur existe
    visitor = await db.visitors.find_one({"id": visitor_id})
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Calculer le score
    score = calculate_kpi_score(kpi.model_dump())
    level = get_discipolat_level(score)
    
    kpi_data = {
        "visitor_id": visitor_id,
        "mois": kpi.mois,
        "presence_dimanche": kpi.presence_dimanche,
        "presence_fi": kpi.presence_fi,
        "presence_reunion_disciples": kpi.presence_reunion_disciples,
        "service_eglise": kpi.service_eglise,
        "consommation_pain_jour": kpi.consommation_pain_jour,
        "bapteme": kpi.bapteme,
        "commentaire": kpi.commentaire,
        "score": score,
        "level": level,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "updated_by": "public"
    }
    
    # Upsert: mettre à jour ou créer
    await db.kpi_discipolat.update_one(
        {"visitor_id": visitor_id, "mois": kpi.mois},
        {"$set": kpi_data},
        upsert=True
    )
    
    # Recalculer le statut moyen du visiteur
    all_kpis = await db.kpi_discipolat.find({"visitor_id": visitor_id}, {"_id": 0}).to_list(100)
    if all_kpis:
        avg_score = sum(k.get("score", 0) for k in all_kpis) / len(all_kpis)
        avg_level = get_discipolat_level(avg_score)
        
        # Mettre à jour le statut du visiteur
        await db.visitors.update_one(
            {"id": visitor_id},
            {"$set": {
                "discipolat_score": round(avg_score, 1),
                "discipolat_level": avg_level,
                "discipolat_updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
    
    return {
        "message": "KPI saved successfully",
        "score": score,
        "level": level
    }

@router.get("/visitors/{visitor_id}/kpi")
async def get_visitor_kpis(visitor_id: str):
    """Récupérer tous les KPIs d'un visiteur (PUBLIC)"""
    kpis = await db.kpi_discipolat.find(
        {"visitor_id": visitor_id},
        {"_id": 0}
    ).sort("mois", -1).to_list(100)
    
    # Calculer le statut moyen
    if kpis:
        avg_score = sum(k.get("score", 0) for k in kpis) / len(kpis)
        avg_level = get_discipolat_level(avg_score)
    else:
        avg_score = 0
        avg_level = "Non classé"
    
    visitor = await db.visitors.find_one({"id": visitor_id}, {"_id": 0, "manual_discipolat_status": 1})
    return {
        "kpis": kpis,
        "average_score": round(avg_score, 1),
        "average_level": avg_level,
        "manual_status": (visitor or {}).get("manual_discipolat_status"),
        "weights": KPI_WEIGHTS
    }

@router.get("/visitors/{visitor_id}/kpi/{mois}")
async def get_visitor_kpi_for_month(visitor_id: str, mois: str):
    """Récupérer le KPI d'un visiteur pour un mois spécifique (PUBLIC)"""
    kpi = await db.kpi_discipolat.find_one(
        {"visitor_id": visitor_id, "mois": mois},
        {"_id": 0}
    )
    
    if not kpi:
        return {
            "visitor_id": visitor_id,
            "mois": mois,
            "presence_dimanche": 0,
            "presence_fi": 0,
            "presence_reunion_disciples": 0,
            "service_eglise": 0,
            "consommation_pain_jour": 0,
            "bapteme": 0,
            "commentaire": "",
            "score": 0,
            "level": "Non classé"
        }
    
    return kpi


@router.get("/visitors/kpi/all-statuses")
async def get_all_visitors_kpi_statuses(current_user: dict = Depends(get_current_user)):
    """Récupérer les statuts KPI moyens de tous les visiteurs de la ville"""
    # Récupérer tous les KPIs
    all_kpis = await db.kpi_discipolat.find({}).to_list(10000)
    
    # Récupérer tous les visiteurs pour les statuts manuels
    all_visitors = await db.visitors.find({}, {"id": 1, "manual_discipolat_status": 1, "manual_discipolat_commentaire": 1}).to_list(10000)
    manual_statuses = {v["id"]: v for v in all_visitors if v.get("manual_discipolat_status")}
    
    # Grouper par visitor_id et calculer la moyenne
    visitor_kpis = {}
    for kpi in all_kpis:
        vid = kpi.get("visitor_id")
        if vid not in visitor_kpis:
            visitor_kpis[vid] = []
        visitor_kpis[vid].append(kpi.get("score", 0))
    
    # Calculer moyenne et niveau pour chaque visiteur
    result = {}
    for vid, scores in visitor_kpis.items():
        if scores:
            avg = round(sum(scores) / len(scores), 1)
            level = get_discipolat_level(avg)
            result[vid] = {"average_score": avg, "level": level, "months_count": len(scores)}
            
            # Ajouter statut manuel si présent
            if vid in manual_statuses:
                result[vid]["manual_status"] = manual_statuses[vid].get("manual_discipolat_status")
                result[vid]["manual_commentaire"] = manual_statuses[vid].get("manual_discipolat_commentaire", "")
    
    # Ajouter les visiteurs avec statut manuel mais sans KPIs
    for vid, v in manual_statuses.items():
        if vid not in result:
            result[vid] = {
                "average_score": 0,
                "level": "Non classé",
                "months_count": 0,
                "manual_status": v.get("manual_discipolat_status"),
                "manual_commentaire": v.get("manual_discipolat_commentaire", "")
            }
    
    return result


class ManualStatusUpdate(BaseModel):
    manual_status: Optional[str] = None
    manual_commentaire: str = ""


@router.post("/visitors/{visitor_id}/manual-status")
async def update_manual_status(visitor_id: str, data: ManualStatusUpdate, current_user: dict = Depends(get_current_user)):
    """Définir un statut manuel pour un visiteur (remplace le calcul automatique)"""
    visitor = await db.visitors.find_one({"id": visitor_id})
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": {
            "manual_discipolat_status": data.manual_status,
            "manual_discipolat_commentaire": data.manual_commentaire,
            "manual_status_updated_at": datetime.now(timezone.utc).isoformat(),
            "manual_status_updated_by": current_user["username"]
        }}
    )
    
    return {"message": "Manual status updated successfully"}


@router.post("/visitors/{visitor_id}/presence")
async def add_presence(visitor_id: str, presence: PresenceAdd, current_user: dict = Depends(get_current_user)):
    visitor = await db.visitors.find_one({"id": visitor_id, "city": current_user["city"]})
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Check permissions for referents/responsables
    if current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        permissions = current_user.get("permissions") or {}
        if not permissions.get("can_mark_presence", True):
            raise HTTPException(status_code=403, detail="Permission denied: cannot mark presence")
    
    presence_entry = PresenceEntry(
        date=presence.date, 
        present=presence.present,
        commentaire=presence.commentaire
    )
    
    field = "presences_dimanche" if presence.type == "dimanche" else "presences_jeudi"
    
    # Check if date already exists, update or add
    existing_presences = visitor.get(field, [])
    date_exists = False
    
    for i, p in enumerate(existing_presences):
        if p["date"] == presence.date:
            existing_presences[i] = presence_entry.model_dump()
            date_exists = True
            break
    
    if not date_exists:
        await db.visitors.update_one(
            {"id": visitor_id},
            {"$push": {field: presence_entry.model_dump()}}
        )
    else:
        await db.visitors.update_one(
            {"id": visitor_id},
            {"$set": {field: existing_presences}}
        )
    
    return {"message": "Presence updated successfully"}

@router.get("/presences/by-date")
async def get_presences_by_date(date: str, current_user: dict = Depends(get_current_user)):
    """Get all presences for a specific date"""
    # Filter visitors by city if not admin/super_admin
    city_filter = {} if current_user["role"] in ["admin", "super_admin", "pasteur"] else {"city": current_user["city"]}
    
    visitors = await db.visitors.find(city_filter).to_list(length=None)
    
    result = []
    for visitor in visitors:
        # Check both dimanche and jeudi presences
        all_presences = visitor.get("presences_dimanche", []) + visitor.get("presences_jeudi", [])
        presence_for_date = next((p for p in all_presences if p.get("date") == date), None)
        
        if presence_for_date:
            result.append({
                "visitor_id": visitor["id"],
                "firstname": visitor["firstname"],
                "lastname": visitor["lastname"],
                "present": presence_for_date.get("present"),
                "commentaire": presence_for_date.get("commentaire")
            })
    
    return result

@router.post("/visitors/{visitor_id}/formation")
async def update_formation(visitor_id: str, formation: FormationUpdate, current_user: dict = Depends(get_current_user)):
    visitor = await db.visitors.find_one({"id": visitor_id, "city": current_user["city"]})
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    field_map = {
        "pcnc": "formation_pcnc",
        "au_coeur_bible": "formation_au_coeur_bible",
        "star": "formation_star"
    }
    
    field = field_map.get(formation.formation_type)
    if not field:
        raise HTTPException(status_code=400, detail="Invalid formation type")
    
    await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": {field: formation.completed}}
    )
    
    return {"message": "Formation updated successfully"}

@router.post("/visitors/{visitor_id}/stop-tracking")
async def stop_tracking(visitor_id: str, stop_data: StopTracking, current_user: dict = Depends(get_current_user)):
    visitor = await db.visitors.find_one({"id": visitor_id, "city": current_user["city"]})
    
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")
    
    # Check permissions for referents/responsables
    if current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        permissions = current_user.get("permissions") or {}
        if not permissions.get("can_stop_tracking", True):
            raise HTTPException(status_code=403, detail="Permission denied: cannot stop tracking")
    
    await db.visitors.update_one(
        {"id": visitor_id},
        {"$set": {
            "tracking_stopped": True,
            "stop_reason": stop_data.reason,
            "stopped_by": current_user["username"],
            "stopped_date": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"message": "Tracking stopped successfully"}

