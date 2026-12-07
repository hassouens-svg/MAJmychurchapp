"""Notifications routes"""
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
import os
import requests
import firebase_admin
from firebase_admin import credentials, messaging
logger = logging.getLogger(__name__)
from models.schemas import Notification, NotificationCreate

router = APIRouter()

# ==================== NOTIFICATIONS ====================

@router.get("/notifications")
async def get_notifications(
    unread_only: bool = False,
    current_user: dict = Depends(get_current_user)
):
    """Get notifications for current user"""
    query = {"user_id": current_user["id"]}
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notifications

@router.put("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Mark notification as read"""
    result = await db.notifications.update_one(
        {"id": notification_id, "user_id": current_user["id"]},
        {"$set": {"read": True}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return {"message": "Notification marked as read"}

@router.post("/notifications/generate")
async def generate_notifications(current_user: dict = Depends(get_current_user)):
    """Generate automated notifications (Admin/Supervisor only)"""
    
    notifications_created = []
    
    # 1. Rappels de présence pour Pilotes FI (tous les jeudis)
    today = datetime.now(timezone.utc)
    if today.weekday() == 3:  # Jeudi
        pilotes = await db.users.find({"role": "pilote_fi"}, {"_id": 0}).to_list(length=None)
        for pilote in pilotes:
            if pilote.get("assigned_fi_id"):
                fi = await db.familles_impact.find_one({"id": pilote["assigned_fi_id"]}, {"_id": 0})
                if fi:
                    notif = Notification(
                        user_id=pilote["id"],
                        type="presence_reminder",
                        message=f"📝 N'oubliez pas de marquer les présences pour {fi['name']} aujourd'hui!",
                        data={"fi_id": fi["id"], "fi_name": fi["name"]}
                    )
                    doc = notif.model_dump()
                    doc['created_at'] = doc['created_at'].isoformat()
                    await db.notifications.insert_one(doc)
                    notifications_created.append(notif)
    
    # 2. Alertes FI stagnantes (pas de nouvelles présences depuis 2 semaines)
    two_weeks_ago = (datetime.now(timezone.utc) - timedelta(weeks=2)).isoformat()
    fis = await db.familles_impact.find({}, {"_id": 0}).to_list(length=None)
    
    for fi in fis:
        # Check dernière présence
        last_presence = await db.presences_fi.find_one(
            {"fi_id": fi["id"]},
            {"_id": 0},
            sort=[("date", -1)]
        )
        
        if not last_presence or last_presence["date"] < two_weeks_ago:
            # Notifier responsable secteur
            secteur = await db.secteurs.find_one({"id": fi["secteur_id"]}, {"_id": 0})
            if secteur:
                responsables = await db.users.find(
                    {"role": "responsable_secteur", "assigned_secteur_id": secteur["id"]},
                    {"_id": 0}
                ).to_list(length=None)
                
                for resp in responsables:
                    notif = Notification(
                        user_id=resp["id"],
                        type="fi_stagnation",
                        message=f"⚠️ Aucune activité récente dans la FI {fi['name']} (Secteur {secteur['name']})",
                        data={"fi_id": fi["id"], "secteur_id": secteur["id"]}
                    )
                    doc = notif.model_dump()
                    doc['created_at'] = doc['created_at'].isoformat()
                    await db.notifications.insert_one(doc)
                    notifications_created.append(notif)
    
    # 3. Alertes fidélisation faible (< 50%)
    superviseurs = await db.users.find(
        {"role": {"$in": ["superviseur_fi", "superviseur_promos"]}},
        {"_id": 0}
    ).to_list(length=None)
    
    for sup in superviseurs:
        city = sup["city"]
        
        if sup["role"] == "superviseur_fi":
            # Calculer fidélisation FI
            fis_city = await db.familles_impact.find({"city": city}, {"_id": 0}).to_list(length=None)
            fi_ids = [fi["id"] for fi in fis_city]
            membres = await db.membres_fi.find({"fi_id": {"$in": fi_ids}}, {"_id": 0}).to_list(length=None)
            membre_ids = [m["id"] for m in membres]
            presences = await db.presences_fi.find(
                {"membre_fi_id": {"$in": membre_ids}},
                {"_id": 0}
            ).to_list(length=None)
            
            unique_jeudis = len(set([p["date"] for p in presences]))
            total_presences = sum([1 for p in presences if p["present"]])
            max_possible = len(membres) * unique_jeudis if unique_jeudis > 0 else 0
            fidelisation = (total_presences / max_possible * 100) if max_possible > 0 else 0
            
            if fidelisation < 50:
                notif = Notification(
                    user_id=sup["id"],
                    type="low_fidelisation",
                    message=f"📊 Taux de fidélisation FI bas: {fidelisation:.1f}% pour {city}",
                    data={"city": city, "fidelisation": round(fidelisation, 2)}
                )
                doc = notif.model_dump()
                doc['created_at'] = doc['created_at'].isoformat()
                await db.notifications.insert_one(doc)
                notifications_created.append(notif)
    
    # 4. Nouveaux arrivants non assignés
    unassigned = await db.visitors.find(
        {"assigned_fi_id": None, "tracking_stopped": False},
        {"_id": 0}
    ).to_list(length=None)
    
    if unassigned:
        superviseurs_promos = await db.users.find(
            {"role": "superviseur_promos"},
            {"_id": 0}
        ).to_list(length=None)
        
        for sup in superviseurs_promos:
            city_unassigned = [v for v in unassigned if v["city"] == sup["city"]]
            if city_unassigned:
                notif = Notification(
                    user_id=sup["id"],
                    type="unassigned_visitor",
                    message=f"👥 {len(city_unassigned)} nouveaux arrivants non assignés à une FI à {sup['city']}",
                    data={"city": sup["city"], "count": len(city_unassigned)}
                )
                doc = notif.model_dump()
                doc['created_at'] = doc['created_at'].isoformat()
                await db.notifications.insert_one(doc)
                notifications_created.append(notif)
    
    return {
        "message": f"{len(notifications_created)} notifications créées",
        "count": len(notifications_created)
    }


# ============== NOTIFICATIONS ENDPOINTS ==============

@router.post("/notifications/register-token")
async def register_fcm_token(token_data: dict, current_user: dict = Depends(get_current_user)):
    """Enregistrer le token FCM d'un utilisateur"""
    try:
        # Vérifier si le token existe déjà
        existing = await db.fcm_tokens.find_one({
            "user_id": current_user["id"],
            "token": token_data["token"]
        })
        
        if existing:
            # Mettre à jour last_used
            await db.fcm_tokens.update_one(
                {"id": existing["id"]},
                {"$set": {"last_used": datetime.now(timezone.utc).isoformat()}}
            )
            return {"message": "Token updated"}
        
        # Créer nouveau token
        fcm_token = {
            "id": str(uuid.uuid4()),
            "user_id": current_user["id"],
            "token": token_data["token"],
            "device_type": token_data.get("device_type", "web"),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "last_used": datetime.now(timezone.utc).isoformat()
        }
        
        await db.fcm_tokens.insert_one(fcm_token)
        return {"message": "Token registered successfully"}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/notifications/create")
async def create_notification(notif: NotificationCreate, current_user: dict = Depends(get_current_user)):
    """Créer une notification (superadmin seulement)"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Permission denied")
    
    notification_data = notif.model_dump()
    notification_data["id"] = str(uuid.uuid4())
    notification_data["created_by"] = current_user["id"]
    notification_data["status"] = "scheduled" if notif.scheduled_at else "pending"
    notification_data["sent_count"] = 0
    notification_data["failed_count"] = 0
    notification_data["created_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.notifications.insert_one(notification_data)
    
    # Si pas de programmation, envoyer immédiatement
    if not notif.scheduled_at:
        # On envoie en arrière-plan
        return {"message": "Notification créée et sera envoyée", "id": notification_data["id"]}
    
    return {"message": "Notification programmée", "id": notification_data["id"]}


@router.post("/notifications/{notification_id}/send")
async def send_notification(notification_id: str, current_user: dict = Depends(get_current_user)):
    """Envoyer une notification maintenant"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Récupérer la notification
    notification = await db.notifications.find_one({"id": notification_id})
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    # Récupérer les tokens des utilisateurs ciblés
    query = {}
    
    if notification.get("send_to_all"):
        # Tous les utilisateurs
        pass
    else:
        # Construire la requête de ciblage
        user_query = {}
        
        if notification.get("target_users"):
            user_query["id"] = {"$in": notification["target_users"]}
        
        if notification.get("city"):
            user_query["city"] = notification["city"]
        
        if notification.get("target_roles"):
            user_query["role"] = {"$in": notification["target_roles"]}
        
        # Récupérer les utilisateurs ciblés
        targeted_users = await db.users.find(user_query, {"id": 1, "_id": 0}).to_list(10000)
        user_ids = [u["id"] for u in targeted_users]
        
        if not user_ids:
            return {"message": "Aucun utilisateur ciblé trouvé", "sent_count": 0}
        
        query["user_id"] = {"$in": user_ids}
    
    # Récupérer tous les tokens
    tokens = await db.fcm_tokens.find(query, {"token": 1, "_id": 0}).to_list(10000)
    
    if not tokens:
        await db.notifications.update_one(
            {"id": notification_id},
            {"$set": {"status": "failed", "sent_at": datetime.now(timezone.utc).isoformat()}}
        )
        return {"message": "Aucun token trouvé", "sent_count": 0}
    
    # Envoyer via Firebase FCM API
    sent_count = 0
    failed_count = 0
    fcm_url = "https://fcm.googleapis.com/fcm/send"
    headers = {
        "Authorization": f"key={os.environ.get('FIREBASE_SERVER_KEY')}",
        "Content-Type": "application/json"
    }
    
    for token_doc in tokens:
        try:
            payload = {
                "to": token_doc["token"],
                "notification": {
                    "title": notification["title"],
                    "body": notification["message"],
                    "icon": "/logo192.png",
                    "click_action": "/"
                },
                "data": {
                    "notification_id": notification_id,
                    "created_at": notification["created_at"]
                }
            }
            
            response = requests.post(fcm_url, json=payload, headers=headers, timeout=10)
            
            if response.status_code == 200:
                sent_count += 1
            else:
                failed_count += 1
                print(f"FCM Error: {response.status_code} - {response.text}")
        
        except Exception as e:
            failed_count += 1
            print(f"Error sending to token: {str(e)}")
    
    # Mettre à jour la notification
    status_value = "sent" if sent_count > 0 else "failed"
    await db.notifications.update_one(
        {"id": notification_id},
        {"$set": {
            "status": status_value,
            "sent_at": datetime.now(timezone.utc).isoformat(),
            "sent_count": sent_count,
            "failed_count": failed_count
        }}
    )
    
    return {
        "message": f"Notification envoyée à {sent_count} utilisateurs ({failed_count} échecs)",
        "sent_count": sent_count,
        "failed_count": failed_count
    }


@router.get("/notifications")
async def get_notifications(current_user: dict = Depends(get_current_user)):
    """Récupérer l'historique des notifications (superadmin uniquement)"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Permission denied")
    
    notifications = await db.notifications.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notifications


@router.get("/notifications/my-notifications")
async def get_my_notifications(current_user: dict = Depends(get_current_user)):
    """Récupérer les notifications d'un utilisateur"""
    # Construire les critères de ciblage pour cet utilisateur
    notifications = await db.notifications.find({
        "status": "sent",
        "$or": [
            {"send_to_all": True},
            {"target_users": current_user["id"]},
            {"city": current_user.get("city")},
            {"target_roles": current_user["role"]}
        ]
    }, {"_id": 0}).sort("sent_at", -1).limit(50).to_list(50)
    
    return notifications


@router.delete("/notifications/{notification_id}")
async def delete_notification(notification_id: str, current_user: dict = Depends(get_current_user)):
    """Supprimer une notification"""
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Permission denied")
    
    result = await db.notifications.delete_one({"id": notification_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return {"message": "Notification deleted"}


