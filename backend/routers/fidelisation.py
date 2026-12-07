"""Fidelisation routes"""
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


router = APIRouter()

# ==================== FIDELISATION ROUTES ====================

def get_week_number(date_str):
    """Get week number from date string"""
    try:
        date = datetime.fromisoformat(date_str)
        return date.isocalendar()[1]
    except Exception:
        return None

def get_weeks_in_month(year, month):
    """Get all week numbers in a given month"""
    first_day = datetime(year, month, 1)
    if month == 12:
        last_day = datetime(year + 1, 1, 1) - timedelta(days=1)
    else:
        last_day = datetime(year, month + 1, 1) - timedelta(days=1)
    
    weeks = set()
    current = first_day
    while current <= last_day:
        weeks.add(current.isocalendar()[1])
        current += timedelta(days=1)
    return sorted(list(weeks))

@router.get("/fidelisation/referent")
async def get_referent_fidelisation(current_user: dict = Depends(get_current_user)):
    """Get fidelisation rate for referent, responsable_promo, superviseur_promos, and promotions roles"""
    
    assigned_month = current_user.get("assigned_month")
    # Pour les rôles sans assigned_month, utiliser tous les visiteurs de la ville
    if not assigned_month and current_user["role"] in ["superviseur_promos", "super_admin", "pasteur"]:
        # Ces rôles voient tous les visiteurs de leur ville
        pass
    elif not assigned_month:
        raise HTTPException(status_code=400, detail="No assigned month")
    
    # Get all visitors for this user
    query = {"city": current_user["city"]}
    
    # Pour referent, responsable_promo ET promotions, filtrer par assigned_month
    # Les superviseurs et admins voient toute la ville
    if assigned_month and current_user["role"] in ["referent", "responsable_promo", "promotions"]:
        # Support multiple months separated by commas (e.g., "2024-08,2025-08,2026-08")
        months_list = [m.strip() for m in assigned_month.split(',')]
        if len(months_list) > 1:
            query["assigned_month"] = {"$in": months_list}
        else:
            query["assigned_month"] = assigned_month
    
    all_visitors = await db.visitors.find(query, {"_id": 0}).to_list(10000)

    
    # Pour la fidélisation, on ne compte que les visiteurs actifs
    visitors = [v for v in all_visitors if not v.get("tracking_stopped")]
    
    # Mais total_visitors compte TOUS (actifs + arrêtés)
    total_visitors = len(all_visitors)
    total_visitors_actifs = len(visitors)
    if total_visitors_actifs == 0:
        # Retourner quand même total_visitors pour affichage
        return {
            "total_visitors": total_visitors,
            "total_visitors_actifs": 0,
            "weekly_rates": [],
            "monthly_average": 0
        }
    
    # Déterminer la plage de dates basée sur les présences réelles
    # Trouver la date min et max des présences
    all_presence_dates = []
    for visitor in visitors:
        for p in visitor.get("presences_dimanche", []):
            date_val = p.get("date")
            if date_val and isinstance(date_val, str):
                all_presence_dates.append(date_val)
        for p in visitor.get("presences_jeudi", []):
            date_val = p.get("date")
            if date_val and isinstance(date_val, str):
                all_presence_dates.append(date_val)
    
    # Parse and validate dates
    valid_dates = []
    from datetime import datetime as dt
    for date_str in all_presence_dates:
        try:
            parsed = dt.strptime(date_str, "%Y-%m-%d")
            valid_dates.append(parsed)
        except (ValueError, TypeError):
            # Skip invalid dates
            continue
    
    if not valid_dates:
        # Pas de présences valides - générer quand même les 52 semaines
        weeks = list(range(1, 53))
    else:
        # Utiliser toutes les 52 semaines de l'année mais ne calculer le taux que pour celles qui ont des présences
        weeks = list(range(1, 53))
    
    weekly_rates = []
    for week in weeks:
        # Count presences for this week with WEIGHTED LOGIC (dimanche x2, jeudi x1)
        total_presences_dimanche = 0
        total_presences_jeudi = 0
        for visitor in visitors:
            for presence in visitor.get("presences_dimanche", []):
                if get_week_number(presence["date"]) == week and presence.get("present", False):
                    total_presences_dimanche += 1
            for presence in visitor.get("presences_jeudi", []):
                if get_week_number(presence["date"]) == week and presence.get("present", False):
                    total_presences_jeudi += 1
        
        # Calculate rate with PONDÉRATION: dimanche x2, jeudi x1
        expected_dimanche = total_visitors_actifs * 1  # 1 dimanche par semaine
        expected_jeudi = total_visitors_actifs * 1  # 1 jeudi par semaine
        max_weighted = (expected_dimanche * 2) + (expected_jeudi * 1)
        actual_weighted = (total_presences_dimanche * 2) + (total_presences_jeudi * 1)
        rate = (actual_weighted / max_weighted * 100) if max_weighted > 0 else 0
        
        weekly_rates.append({
            "week": week,
            "rate": round(rate, 2),
            "presences": total_presences_dimanche + total_presences_jeudi,
            "expected": expected_dimanche + expected_jeudi
        })
    
    # Calculate monthly average
    monthly_average = sum(w["rate"] for w in weekly_rates) / len(weekly_rates) if weekly_rates else 0
    
    # Compter NA et NC de TOUS les visiteurs
    total_na = len([v for v in all_visitors if "Nouveau Arrivant" in v.get("types", [])])
    total_nc = len([v for v in all_visitors if "Nouveau Converti" in v.get("types", [])])
    
    return {
        "total_visitors": total_visitors,
        "total_visitors_actifs": total_visitors_actifs,
        "total_na": total_na,
        "total_nc": total_nc,
        "weekly_rates": weekly_rates,
        "monthly_average": round(monthly_average, 2)
    }

@router.get("/fidelisation/admin")
async def get_admin_fidelisation(week: int = None, month: str = None, current_user: dict = Depends(get_current_user)):
    """Get fidelisation rates for all referents (admin view)"""
    
    # Get all referents (all cities for pasteur/super_admin, own city for responsable_eglise and others)
    ref_query = {"role": "referent"}
    if current_user["role"] not in ["pasteur", "super_admin"]:
        ref_query["city"] = current_user["city"]
    
    referents = await db.users.find(ref_query, {"_id": 0, "password": 0}).to_list(1000)
    
    results = []
    
    for referent in referents:
        assigned_month = referent.get("assigned_month")
        if not assigned_month:
            continue
        
        # Get visitors for this referent  
        visitors = await db.visitors.find({
            "city": referent["city"],
            "assigned_month": assigned_month,
            "tracking_stopped": False
        }, {"_id": 0}).to_list(10000)
        
        total_visitors = len(visitors)
        if total_visitors == 0:
            continue
        
        # Déterminer la plage de dates basée sur les présences réelles
        # Trouver la date min et max des présences
        all_presence_dates = []
        for visitor in visitors:
            for p in visitor.get("presences_dimanche", []):
                if p.get("date"):
                    all_presence_dates.append(p["date"])
            for p in visitor.get("presences_jeudi", []):
                if p.get("date"):
                    all_presence_dates.append(p["date"])
        
        if not all_presence_dates:
            # Pas de présences, utiliser le mois assigné
            year, ref_month = map(int, assigned_month.split("-"))
            weeks = get_weeks_in_month(year, ref_month)
        else:
            # Utiliser la date la plus ancienne des présences pour déterminer les semaines
            min_date_str = min(all_presence_dates)
            max_date_str = max(all_presence_dates)
            min_date = datetime.strptime(min_date_str, "%Y-%m-%d")
            max_date = datetime.strptime(max_date_str, "%Y-%m-%d")
            
            # Calculer toutes les semaines entre min et max
            weeks = set()
            current = min_date
            while current <= max_date:
                weeks.add(current.isocalendar()[1])
                current += timedelta(days=1)
            weeks = sorted(list(weeks))
        
        # Filter by month if specified
        if month and assigned_month != month:
            continue
        
        # Filter by week if specified
        if week:
            weeks = [week] if week in weeks else []
        
        weekly_rates = []
        for w in weeks:
            # Count presences with WEIGHTED LOGIC (dimanche x2, jeudi x1)
            total_presences_dimanche = 0
            total_presences_jeudi = 0
            for visitor in visitors:
                for presence in visitor.get("presences_dimanche", []):
                    if get_week_number(presence["date"]) == w and presence.get("present", False):
                        total_presences_dimanche += 1
                for presence in visitor.get("presences_jeudi", []):
                    if get_week_number(presence["date"]) == w and presence.get("present", False):
                        total_presences_jeudi += 1
            
            # Calculate rate with PONDÉRATION: dimanche x2, jeudi x1
            expected_dimanche = total_visitors * 1  # 1 dimanche par semaine
            expected_jeudi = total_visitors * 1  # 1 jeudi par semaine
            max_weighted = (expected_dimanche * 2) + (expected_jeudi * 1)
            actual_weighted = (total_presences_dimanche * 2) + (total_presences_jeudi * 1)
            rate = (actual_weighted / max_weighted * 100) if max_weighted > 0 else 0
            
            weekly_rates.append({
                "week": w,
                "rate": round(rate, 2),
                "presences": total_presences_dimanche + total_presences_jeudi,
                "expected": expected_dimanche + expected_jeudi
            })
        
        monthly_average = sum(w["rate"] for w in weekly_rates) / len(weekly_rates) if weekly_rates else 0
        
        results.append({
            "referent_username": referent["username"],
            "referent_id": referent["id"],
            "assigned_month": assigned_month,
            "total_visitors": total_visitors,
            "weekly_rates": weekly_rates,
            "monthly_average": round(monthly_average, 2)
        })
    
    return results

