"""Auth + User management routes"""
from fastapi import APIRouter, HTTPException, Depends, status, Body, Request, Header, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from utils.database import db
from utils.auth import get_current_user, is_super_admin, is_superviseur, hash_password, verify_password, create_access_token, security, require_account, read_gate, sign_gate, identifiant_signe
import uuid
from uuid import uuid4
import urllib.parse
import logging

logger = logging.getLogger(__name__)
from models.schemas import User, UserCreate, UserLogin, UserUpdate, Visitor, VisitorCreate

router = APIRouter()

# ==================== AUTH ROUTES ====================

@router.post("/auth/login")
async def login(user_login: UserLogin):
    # Plusieurs comptes peuvent porter le même identifiant (ancienne base) : on garde celui dont le mot de passe correspond
    candidats = await db.users.find({"username": user_login.username}, {"_id": 0}).to_list(None)
    user = next((u for u in candidats if u.get("password") and verify_password(user_login.password, u["password"])), None)

    from routers.journal import ecrire
    if not user:
        await ecrire({"type": "connexion_compte_refusee", "acces": "compte", "identifiant": user_login.username[:60]})
        raise HTTPException(status_code=401, detail="Nom d'utilisateur ou mot de passe incorrect")
    await ecrire({"type": "connexion_compte", "acces": "compte", "compte_id": user["id"], "role": user.get("role"),
                  "ville": user.get("city")})
    
    # Check if user is blocked
    if user.get("is_blocked", False):
        raise HTTPException(status_code=403, detail="Votre compte a été bloqué. Contactez l'administrateur.")
    # Ancienne connexion : seulement les comptes Administrateur. Key Users et STARS passent par la page d'accès.
    from utils.niveaux import MESSAGE_ANCIEN, ROLES_ADMIN
    if user.get("niveau") or user.get("role") not in ROLES_ADMIN:
        raise HTTPException(status_code=403, detail="Connectez-vous depuis la page d'accès de l'application." if user.get("niveau") else MESSAGE_ANCIEN)
    
    # Utiliser la ville du compte utilisateur (déjà attribuée à la création)
    user_city = user.get("city", "")
    
    # If department is specified, use it; otherwise use user's default role
    final_role = user["role"]
    if user_login.department:
        # Map department choices to roles
        dept_to_role = {
            "accueil": "accueil",
            "promotions": "promotions"
        }
        final_role = dept_to_role.get(user_login.department, user["role"])
    
    # Create token with user's city from account
    token = create_access_token({"sub": user["id"], "role": final_role, "city": user_city})
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "username": user["username"],
            "city": user_city,
            "role": final_role,
            "assigned_month": user.get("assigned_month"),
            "assigned_secteur_id": user.get("assigned_secteur_id"),
            "assigned_fi_id": user.get("assigned_fi_id"),
            "team_members": user.get("team_members", []),
            "promo_name": user.get("promo_name")
        }
    }

class ConnexionSite(BaseModel):
    identifiant: str
    password: str
    ticket: str


SESSION_SITE_MS = 30 * 24 * 3600 * 1000


@router.post("/auth/connexion-site")
async def connexion_site(data: ConnexionSite):
    """
    Connexion d'un compte créé par le superadmin directement depuis la page d'accès du site.
    Le ticket, délivré par la porte (api/_gate.js) après le code de vérification, prouve que le code a été recopié
    et ne vaut que pour l'identifiant saisi. Renvoie une session de porte liée au compte (ville et rôle du compte).
    """
    import asyncio
    import re
    import time
    from routers.journal import ecrire

    identifiant = data.identifiant.strip()
    ticket = read_gate(data.ticket, "ticket")
    if not ticket or ticket.get("e") != identifiant_signe(identifiant):
        raise HTTPException(status_code=400, detail="Le code de vérification a expiré. Recommencez.")
    # Niveau 1 · Hyper Admin : choix entre l'Espace Technique et l'Espace Gestion
    from routers.hyper import sessions_hyper, identifiants_hyper
    if identifiants_hyper(identifiant, data.password):
        return await sessions_hyper()
    from utils.eglises import PRINCIPALE, espace, toutes_les_eglises
    # Le compte est cherché dans chaque église (l'église d'origine d'abord) ; ses données restent dans son église
    user, code = None, PRINCIPALE
    for e in await toutes_les_eglises():
        if not e["principale"] and not e.get("actif", True):
            continue
        async with espace(e["id"]):
            candidats = await db.users.find(
                {"username": {"$regex": f"^{re.escape(identifiant)}$", "$options": "i"}}, {"_id": 0}).to_list(None)
        user = next((u for u in candidats if u.get("password") and verify_password(data.password, u["password"])), None)
        if user:
            code = e["id"]
            break
    if not user:
        await ecrire({"type": "connexion_refusee", "acces": "compte", "identifiant": identifiant[:60]})
        await asyncio.sleep(0.8)
        raise HTTPException(status_code=401, detail="Identifiant ou mot de passe incorrect.")
    if user.get("is_blocked"):
        raise HTTPException(status_code=403, detail="Votre compte a été bloqué. Contactez l'administrateur.")
    from utils.niveaux import MESSAGE_ANCIEN, ROLE_INTERNE, compte_actif
    if not compte_actif(user):
        await ecrire({"type": "connexion_refusee", "acces": "compte", "identifiant": identifiant[:60], "detail": "ancien compte"})
        raise HTTPException(status_code=403, detail=MESSAGE_ANCIEN)
    if user.get("niveau"):
        user["role"] = ROLE_INTERNE
    session = {"k": "session", "s": "compte", "u": user["id"], "r": user.get("role"), "v": user.get("city") or "",
               "exp": int(time.time() * 1000) + SESSION_SITE_MS}
    if user.get("niveau"):
        session["n"] = user["niveau"]
    if code != PRINCIPALE:
        session["t"] = code  # église du compte : toutes ses requêtes iront dans les tables de cette église
    async with espace(code):
        await ecrire({"type": "connexion", "acces": "compte", "compte_id": user["id"], "role": user.get("role"), "ville": user.get("city")})
    jeton = sign_gate(session)
    return {
        "token": jeton,
        "user": {
            "id": user["id"], "username": user["username"], "city": user.get("city") or "", "role": user["role"],
            "assigned_month": user.get("assigned_month"), "assigned_secteur_id": user.get("assigned_secteur_id"),
            "assigned_fi_id": user.get("assigned_fi_id"), "team_members": user.get("team_members", []),
            "promo_name": user.get("promo_name"), "acces": "compte",
            "niveau": user.get("niveau"), "modules": user.get("modules") or [], "nom": user.get("nom") or "",
        },
    }


@router.post("/auth/register")
async def register_visitor(visitor_data: VisitorCreate):
    """Public registration form for new visitors"""
    # Calculate assigned_month from visit_date
    try:
        if visitor_data.visit_date:
            visit_dt = datetime.fromisoformat(visitor_data.visit_date)
            assigned_month = visit_dt.strftime("%Y-%m")
        else:
            assigned_month = datetime.now(timezone.utc).strftime("%Y-%m")
            visitor_data.visit_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    except Exception:
        assigned_month = datetime.now(timezone.utc).strftime("%Y-%m")
    
    visitor = Visitor(**visitor_data.model_dump(), assigned_month=assigned_month)
    doc = visitor.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.visitors.insert_one(doc)
    return {"message": "Registration successful", "id": visitor.id}

# ==================== USER ROUTES ====================

@router.post("/users")
async def create_user(user_data: UserCreate, current_user: dict = Depends(require_account())):
    """Create a new user - Super Admin can create any role, others can create referents only"""
    # Permission checks
    if current_user["role"] == "super_admin":
        # Super admin can create any user
        pass
    elif current_user["role"] == "responsable_eglise":
        # Responsable d'église can create all user types EXCEPT super_admin, pasteur, and other responsable_eglise
        if user_data.role in ["super_admin", "pasteur", "responsable_eglise"]:
            raise HTTPException(status_code=403, detail="You cannot create super_admin, pasteur, or responsable_eglise users")
        # Force city to be the same as responsable_eglise's city
        user_data.city = current_user["city"]
    elif current_user["role"] in ["superviseur_promos", "promotions"]:
        # Superviseurs can only create referents
        if user_data.role not in ["referent", "accueil", "promotions"]:
            raise HTTPException(status_code=403, detail="You can only create referent, accueil, or promotions users")
    elif current_user["role"] == "responsable_secteur":
        # Responsable secteur can only create pilotes
        if user_data.role != "pilote_fi":
            raise HTTPException(status_code=403, detail="You can only create pilote_fi users")
        # Force city to be the same
        user_data.city = current_user["city"]
    elif current_user["role"] == "superviseur_fi":
        # Superviseur FI can create pilotes and responsable_secteur
        if user_data.role not in ["pilote_fi", "responsable_secteur"]:
            raise HTTPException(status_code=403, detail="You can only create pilote_fi or responsable_secteur users")
        # Force city to be the same
        user_data.city = current_user["city"]
    else:
        raise HTTPException(status_code=403, detail="Not authorized to create users")
    
    # L'identifiant sert à se connecter depuis la page d'accès : il doit être unique dans toute l'application
    import re
    user_data.username = user_data.username.strip()
    existing = await db.users.find_one({"username": {"$regex": f"^{re.escape(user_data.username)}$", "$options": "i"}})
    from utils.eglises import identifiant_pris
    if existing or await identifiant_pris(user_data.username):  # unique aussi entre les églises
        raise HTTPException(status_code=400, detail="Cet identifiant est déjà utilisé.")
    
    # Hash password and create user
    hashed_pw = hash_password(user_data.password)
    
    # Create dict from user_data and replace password with hashed version
    user_dict = user_data.model_dump()
    user_dict['password'] = hashed_pw  # jamais de mot de passe en clair dans la base
    
    # Set default permissions for referents if not provided
    if user_data.role == "referent" and not user_dict.get('permissions'):
        user_dict['permissions'] = {
            "can_view_all_months": False,
            "can_edit_visitors": True,
            "can_stop_tracking": True,
            "can_add_comments": True,
            "can_mark_presence": True,
            "can_view_analytics": False
        }
    
    user = User(**user_dict)
    
    doc = user.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.users.insert_one(doc)
    return {"message": "User created successfully", "id": user.id}

@router.post("/users/referent")
async def create_referent(user_data: UserCreate, current_user: dict = Depends(require_account())):
    """Legacy endpoint for creating referents - redirects to /users"""
    return await create_user(user_data, current_user)

@router.get("/users/referents")
async def get_referents(current_user: dict = Depends(require_account())):
    # Get all users - seul super_admin voit toutes les villes
    query = {"role": {"$in": ["referent", "accueil", "promotions", "superviseur_promos", "superviseur_fi", "pilote_fi", "responsable_secteur", "pasteur", "super_admin", "responsable_eglise", "gestion_projet", "responsable_evangelisation", "respo_departement", "star"]}}
    
    # Seul super_admin peut voir toutes les villes, tous les autres voient uniquement leur ville
    if current_user["role"] != "super_admin":
        query["city"] = current_user["city"]
    
    referents = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    
    return referents

@router.put("/users/{user_id}")
async def update_user(user_id: str, update_data: UserUpdate, current_user: dict = Depends(require_account())):
    """Update user information"""
    
    # Cas spécial : permettre aux users de mettre à jour leurs propres informations
    is_self_update = (user_id == current_user["id"])
    
    # Liste des champs autorisés pour mise à jour de soi-même
    allowed_self_update_fields = {'team_members', 'promo_name', 'assigned_month'}
    
    # Vérifier si uniquement des champs autorisés sont modifiés
    update_dict = update_data.dict(exclude_unset=True)
    is_only_allowed_fields = all(
        field in allowed_self_update_fields 
        for field in update_dict.keys()
    )
    
    # Si c'est une mise à jour de soi-même avec uniquement les champs autorisés
    if is_self_update and is_only_allowed_fields:
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        # Mettre à jour les champs autorisés
        await db.users.update_one({"id": user_id}, {"$set": update_dict})
        return {"message": "User updated successfully"}
    
    # Sinon, vérifier les permissions normales
    
    # Super admin can update users from any city, others only from their city
    if current_user["role"] == "super_admin":
        user = await db.users.find_one({"id": user_id})
    else:
        user = await db.users.find_one({"id": user_id, "city": current_user["city"]})
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Responsable secteur and superviseur_fi can only update pilotes
    if current_user["role"] in ["responsable_secteur", "superviseur_fi"]:
        if user["role"] != "pilote_fi":
            raise HTTPException(status_code=403, detail="Can only update pilotes")
    
    # Build update dict with only provided fields
    update_dict = {}
    if update_data.username is not None:
        # Check if new username already exists
        city_filter = {}  # identifiant unique dans toute l'application (connexion depuis la page d'accès)
        existing = await db.users.find_one({
            "username": update_data.username,
            "id": {"$ne": user_id},
            **city_filter
        })
        from utils.eglises import code_courant, identifiant_pris
        if not existing and await identifiant_pris(update_data.username, sauf=code_courant()):
            existing = True  # identifiant déjà pris dans une autre église
        if existing:
            raise HTTPException(status_code=400, detail="Username already exists")
        update_dict["username"] = update_data.username
    
    if update_data.assigned_month is not None:
        update_dict["assigned_month"] = update_data.assigned_month
    
    if update_data.promo_name is not None:
        update_dict["promo_name"] = update_data.promo_name
    
    if update_data.assigned_fi_id is not None:
        update_dict["assigned_fi_id"] = update_data.assigned_fi_id
    
    if update_data.assigned_fi_ids is not None:
        update_dict["assigned_fi_ids"] = update_data.assigned_fi_ids
    
    if update_data.assigned_secteur_id is not None:
        update_dict["assigned_secteur_id"] = update_data.assigned_secteur_id
    
    if update_data.permissions is not None:
        update_dict["permissions"] = update_data.permissions
    
    if update_data.team_members is not None:
        update_dict["team_members"] = update_data.team_members
    
    if update_dict:
        await db.users.update_one({"id": user_id}, {"$set": update_dict})
    
    return {"message": "User updated successfully"}

@router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(require_account())):
    """Delete a user (Admin only)"""
    user_to_delete = await db.users.find_one({"id": user_id})
    if not user_to_delete:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Super admin can delete anyone
    if is_super_admin(current_user):
        await db.users.delete_one({"id": user_id})
        return {"message": "User deleted successfully"}
    
    # Regular admin or promotions can only delete users from their city (but not other admins)
    if current_user["role"] in ["superviseur_promos", "promotions"]:
        if user_to_delete["city"] != current_user["city"]:
            raise HTTPException(status_code=403, detail="Cannot delete users from other cities")
        if user_to_delete["role"] in ["superviseur_promos", "promotions"]:
            raise HTTPException(status_code=403, detail="Cannot delete other admins")
        await db.users.delete_one({"id": user_id})
        return {"message": "User deleted successfully"}
    
    # Superviseur FI can delete pilote_fi and responsable_secteur from their city
    if current_user["role"] == "superviseur_fi":
        if user_to_delete["city"] != current_user["city"]:
            raise HTTPException(status_code=403, detail="Cannot delete users from other cities")
        if user_to_delete["role"] not in ["pilote_fi", "responsable_secteur"]:
            raise HTTPException(status_code=403, detail="Can only delete pilotes and responsables de secteur")
        await db.users.delete_one({"id": user_id})
        return {"message": "User deleted successfully"}
    
    # Responsable secteur can delete pilote_fi from their city (even if assigned to FI)
    if current_user["role"] == "responsable_secteur":
        if user_to_delete["city"] != current_user["city"]:
            raise HTTPException(status_code=403, detail="Cannot delete users from other cities")
        if user_to_delete["role"] != "pilote_fi":
            raise HTTPException(status_code=403, detail="Can only delete pilotes")
        
        # Désassigner le pilote de toutes les FI avant de le supprimer
        await db.familles_impact.update_many(
            {"pilote_ids": user_id},
            {"$pull": {"pilote_ids": user_id}}
        )
        
        await db.users.delete_one({"id": user_id})
        return {"message": "User deleted successfully"}
    
    raise HTTPException(status_code=403, detail="Only admin can delete users")

@router.put("/users/{user_id}/block")
async def block_user(user_id: str, current_user: dict = Depends(require_account())):
    """Block a user (Super Admin only)"""
    if not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Only super admin can block users")
    
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one({"id": user_id}, {"$set": {"is_blocked": True}})
    return {"message": "User blocked successfully"}

@router.put("/users/{user_id}/unblock")
async def unblock_user(user_id: str, current_user: dict = Depends(require_account())):
    """Unblock a user (Super Admin only)"""
    if not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Only super admin can unblock users")
    
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one({"id": user_id}, {"$set": {"is_blocked": False}})
    return {"message": "User unblocked successfully"}

class PasswordReset(BaseModel):
    new_password: str



@router.put("/users/{user_id}/reset-password")
async def reset_user_password(user_id: str, password_data: PasswordReset, current_user: dict = Depends(require_account())):
    """Reset user password (Super Admin only)"""
    if not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Only super admin can reset passwords")
    
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Hash new password
    hashed_password = hash_password(password_data.new_password)
    await db.users.update_one(
        {"id": user_id}, 
        {"$set": {"password": hashed_password}, "$unset": {"plain_password": ""}}
    )
    return {"message": "Password reset successfully"}


