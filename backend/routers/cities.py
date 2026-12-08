"""Cities management + Init data"""
from fastapi import APIRouter, HTTPException, Depends, status, Body, Request, Header, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from utils.database import db
from utils.auth import get_current_user, is_super_admin, is_superviseur, hash_password, verify_password, create_access_token, security, require_account
import uuid
from uuid import uuid4
import urllib.parse
import logging

logger = logging.getLogger(__name__)
from models.schemas import City, CityCreate, User

router = APIRouter()

# ==================== CITY ROUTES ====================

@router.post("/cities")
async def create_city(city_data: CityCreate, current_user: dict = Depends(require_account())):
    
    # Check if city already exists
    existing = await db.cities.find_one({"name": city_data.name})
    if existing:
        raise HTTPException(status_code=400, detail="City already exists")
    
    city = City(**city_data.model_dump())
    await db.cities.insert_one(city.model_dump())
    
    return city

@router.get("/cities")
async def get_cities():
    cities = await db.cities.find({}, {"_id": 0}).to_list(1000)
    return cities

@router.get("/cities/public")
async def get_cities_public():
    """Get list of cities with countries - Public endpoint"""
    cities = await db.cities.find({}, {"_id": 0, "id": 1, "name": 1, "country": 1}).to_list(1000)
    return [city for city in cities if city.get("name")]

@router.post("/cities/initialize")
async def initialize_cities(current_user: dict = Depends(require_account())):
    """Initialize all cities with their countries - Creates cities if they don't exist"""
    
    from uuid import uuid4
    
    # Define all cities with their countries
    cities_data = [
        {'name': 'Milan', 'country': 'Italie'},
        {'name': 'Rome', 'country': 'Italie'},
        {'name': 'Perugia', 'country': 'Italie'},
        {'name': 'Bologne', 'country': 'Italie'},
        {'name': 'Turin', 'country': 'Italie'},
        {'name': 'Dijon', 'country': 'France'},
        {'name': 'Auxerre', 'country': 'France'},
        {'name': 'Besançon', 'country': 'France'},
        {'name': 'Chalon-Sur-Saone', 'country': 'France'},
        {'name': 'Dole', 'country': 'France'},
        {'name': 'Sens', 'country': 'France'}
    ]
    
    created_count = 0
    updated_count = 0
    
    for city_data in cities_data:
        # Check if city exists (case-insensitive)
        existing = await db.cities.find_one({
            'name': {'$regex': f'^{city_data["name"]}$', '$options': 'i'}
        })
        
        if existing:
            # Update existing city
            result = await db.cities.update_one(
                {'_id': existing['_id']},
                {'$set': {'country': city_data['country']}}
            )
            if result.modified_count > 0:
                updated_count += 1
        else:
            # Create new city
            new_city = {
                'id': str(uuid4()),
                'name': city_data['name'],
                'country': city_data['country']
            }
            await db.cities.insert_one(new_city)
            created_count += 1
    
    return {
        "success": True,
        "message": f"{created_count} villes créées, {updated_count} villes mises à jour",
        "created_count": created_count,
        "updated_count": updated_count,
        "total_cities": await db.cities.count_documents({})
    }

@router.put("/cities/{city_id}")
async def update_city(city_id: str, city_data: CityCreate, current_user: dict = Depends(require_account())):
    """Update city name (Admin only)"""
    
    # Check if new name already exists (excluding current city)
    existing = await db.cities.find_one({
        "name": city_data.name,
        "id": {"$ne": city_id}
    })
    if existing:
        raise HTTPException(status_code=400, detail="City name already exists")
    
    # Get the old city name before updating
    old_city = await db.cities.find_one({"id": city_id})
    if not old_city:
        raise HTTPException(status_code=404, detail="City not found")
    
    old_name = old_city["name"]
    
    # Update city name
    result = await db.cities.update_one(
        {"id": city_id},
        {"$set": {"name": city_data.name}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="City not found")
    
    # Update all users with this city
    await db.users.update_many(
        {"city": old_name},
        {"$set": {"city": city_data.name}}
    )
    
    # Update all visitors with this city
    await db.visitors.update_many(
        {"city": old_name},
        {"$set": {"city": city_data.name}}
    )
    
    return {"message": "City updated successfully"}

@router.delete("/cities/{city_id}")
async def delete_city(city_id: str, current_user: dict = Depends(require_account())):
    """Delete a city (Admin only)"""
    
    city = await db.cities.find_one({"id": city_id})
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    
    city_name = city["name"]
    
    # Check if city has users or visitors
    users_count = await db.users.count_documents({"city": city_name})
    visitors_count = await db.visitors.count_documents({"city": city_name})
    
    if users_count > 0 or visitors_count > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot delete city with {users_count} users and {visitors_count} visitors"
        )
    
    # Delete the city
    await db.cities.delete_one({"id": city_id})
    
    return {"message": "City deleted successfully"}

@router.get("/cities/{city_id}/stats")
async def get_city_stats(
    city_id: str,
    year: Optional[int] = None,
    month: Optional[int] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get comprehensive statistics for a specific city with year/month filters"""
    
    city = await db.cities.find_one({"id": city_id})
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    
    city_name = city["name"]
    
    # Build query with filters
    query = {"city": city_name}
    if year and month:
        query["assigned_month"] = f"{year}-{month:02d}"
    elif year:
        query["assigned_month"] = {"$regex": f"^{year}-"}
    elif month:
        query["assigned_month"] = {"$regex": f"-{month:02d}$"}
    
    # PROMOTIONS STATS
    visitors = await db.visitors.find(query).to_list(10000)
    na_count = sum(1 for v in visitors if "Nouveau Arrivant" in v.get("types", []))
    nc_count = sum(1 for v in visitors if "Nouveau Converti" in v.get("types", []))
    dp_count = sum(1 for v in visitors if "De Passage" in v.get("types", []))
    
    # Calculate average fidelisation for promotions
    total_fidelisation = 0
    promo_count = 0
    for visitor in visitors:
        if visitor.get("presences_dimanche") or visitor.get("presences_jeudi"):
            total_presences = len([p for p in visitor.get("presences_dimanche", []) if p.get("present")]) + len([p for p in visitor.get("presences_jeudi", []) if p.get("present")])
            expected = (len(visitor.get("presences_dimanche", [])) + len(visitor.get("presences_jeudi", [])))
            if expected > 0:
                total_fidelisation += (total_presences / expected) * 100
                promo_count += 1
    avg_fidelisation_promos = (total_fidelisation / promo_count) if promo_count > 0 else 0
    
    # FAMILLE D'IMPACT STATS
    fi_query = {"ville": city_name}  # Note: FI uses "ville" not "city"
    fis = await db.familles_impact.find(fi_query, {"_id": 0}).to_list(10000)
    secteurs = await db.secteurs.find({"ville": city_name}, {"_id": 0}).to_list(1000)
    
    # Count FI members from membres_fi collection
    fi_ids = [fi["id"] for fi in fis]
    membres_query = {"fi_id": {"$in": fi_ids}} if fi_ids else {"fi_id": None}
    membres = await db.membres_fi.find(membres_query, {"_id": 0}).to_list(10000)
    total_fi_members = len(membres)
    
    # Calculate FI fidelisation from presences_fi collection
    presences_query = {"fi_id": {"$in": fi_ids}} if fi_ids else {"fi_id": None}
    if year and month:
        presences_query["date"] = {"$regex": f"^{year}-{month:02d}"}
    elif year:
        presences_query["date"] = {"$regex": f"^{year}"}
    
    presences = await db.presences_fi.find(presences_query, {"_id": 0}).to_list(100000)
    
    # Calculate fidelisation per member
    fi_fidelisation = 0
    fi_count = 0
    for membre in membres:
        membre_presences = [p for p in presences if p.get("membre_fi_id") == membre["id"]]
        if membre_presences:
            present_count = sum(1 for p in membre_presences if p.get("present"))
            if len(membre_presences) > 0:
                fi_fidelisation += (present_count / len(membre_presences)) * 100
                fi_count += 1
    
    avg_fidelisation_fi = (fi_fidelisation / fi_count) if fi_count > 0 else 0
    
    # CULTE STATS
    culte_query = {"ville": city_name}
    if year and month:
        culte_query["date"] = {"$regex": f"^{year}-{month:02d}"}
    elif year:
        culte_query["date"] = {"$regex": f"^{year}"}
    
    culte_stats = await db.culte_stats.find(culte_query).to_list(10000)
    
    total_adultes = sum(s.get("nombre_adultes", 0) for s in culte_stats)
    total_enfants = sum(s.get("nombre_enfants", 0) for s in culte_stats)
    total_stars = sum(s.get("nombre_stars", 0) for s in culte_stats)
    culte_count = len(culte_stats)
    
    avg_adultes = (total_adultes / culte_count) if culte_count > 0 else 0
    avg_enfants = (total_enfants / culte_count) if culte_count > 0 else 0
    avg_stars = (total_stars / culte_count) if culte_count > 0 else 0
    
    return {
        "city_name": city_name,
        "filters": {
            "year": year,
            "month": month
        },
        "promotions": {
            "nouveaux_arrivants": na_count,
            "nouveaux_convertis": nc_count,
            "de_passage": dp_count,
            "avg_fidelisation": round(avg_fidelisation_promos, 2)
        },
        "familles_impact": {
            "nombre_secteurs": len(secteurs),
            "nombre_familles": len(fis),
            "total_membres": total_fi_members,
            "avg_fidelisation": round(avg_fidelisation_fi, 2)
        },
        "culte_stats": {
            "avg_adultes": round(avg_adultes, 1),
            "avg_enfants": round(avg_enfants, 1),
            "avg_stars": round(avg_stars, 1),
            "total_services": culte_count
        },
        "evangelisation": await get_evangelisation_stats_for_city(city_name, year, month)
    }

async def get_evangelisation_stats_for_city(city_name: str, year: Optional[int], month: Optional[int]):
    """Helper to get evangelisation stats for a city"""
    query = {"ville": city_name}
    
    if year and month:
        query["date"] = {"$regex": f"^{year}-{month:02d}"}
    elif year:
        query["date"] = {"$regex": f"^{year}"}
    
    records = await db.evangelisation.find(query).to_list(1000)
    
    stats = {
        "eglise": {
            "nombre_gagneurs_ame": 0,
            "nombre_personnes_receptives": 0,
            "nombre_priere_salut": 0,
            "nombre_contacts_pris": 0,
            "nombre_ames_invitees": 0,
            "nombre_miracles": 0
        },
        "familles_impact": {
            "nombre_gagneurs_ame": 0,
            "nombre_personnes_receptives": 0,
            "nombre_priere_salut": 0,
            "nombre_contacts_pris": 0,
            "nombre_ames_invitees": 0,
            "nombre_miracles": 0
        }
    }
    
    for record in records:
        if record.get("eglise"):
            for key in stats["eglise"]:
                stats["eglise"][key] += record["eglise"].get(key, 0)
        
        if record.get("familles_impact"):
            for key in stats["familles_impact"]:
                stats["familles_impact"][key] += record["familles_impact"].get(key, 0)
    
    return stats


# ==================== INIT DATA ====================

@router.post("/init")
async def init_data():
    """Initialize default data"""
    # Create default cities
    default_cities = [
        "Dijon", "Chalon-Sur-Saone", "Dole", "Besançon", 
        "Sens", "Milan", "Perugia", "Rome"
    ]
    
    for city_name in default_cities:
        existing = await db.cities.find_one({"name": city_name})
        if not existing:
            city = City(name=city_name)
            await db.cities.insert_one(city.model_dump())
    
    # Create default superviseur_promos for Dijon
    existing_admin = await db.users.find_one({"username": "superviseur_promos", "city": "Dijon"})
    if not existing_admin:
        superviseur = User(
            username="superviseur_promos",
            password=hash_password("superviseur123"),
            city="Dijon",
            role="superviseur_promos"
        )
        doc = superviseur.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.users.insert_one(doc)
    
    # Create Super Admin account
    existing_superadmin = await db.users.find_one({"username": "superadmin"})
    if not existing_superadmin:
        superadmin = User(
            username="superadmin",
            password=hash_password("superadmin123"),
            city="Dijon",
            role="super_admin"
        )
        doc = superadmin.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.users.insert_one(doc)
    
    # Create Pasteur account
    existing_pasteur = await db.users.find_one({"username": "pasteur"})
    if not existing_pasteur:
        pasteur = User(
            username="pasteur",
            password=hash_password("pasteur123"),
            city="Dijon",
            role="pasteur"
        )
        doc = pasteur.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.users.insert_one(doc)
    
    # Migrate old "admin" roles to "superviseur_promos"
    await db.users.update_many(
        {"role": "admin"},
        {"$set": {"role": "superviseur_promos"}}
    )
    
    return {"message": "Initialization complete"}

