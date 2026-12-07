"""Bergeries + Disciples + Comptes Rendus + KPI"""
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
from utils.static_data import STATIC_BERGERIES_DISCIPLES
logger = logging.getLogger(__name__)
from models.schemas import CompteRenduBergerie, CompteRenduBergerieCreate, KPIDiscipolatEntry, ManualStatusUpdate
from utils.helpers import get_discipolat_level, calculate_kpi_score, KPI_WEIGHTS

router = APIRouter()

# ==============================================
# BERGERIE - SYSTÈME DE REPRODUCTION
# ==============================================

class BergerieObjectif(BaseModel):
    """Objectifs mensuels d'une bergerie"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bergerie_month: str  # "01" à "12" (le mois de la bergerie)
    ville: str
    annee: int  # L'année de référence (ex: 2025)
    mois_cible: str  # Le mois pour lequel on fixe l'objectif (ex: "2025-09")
    objectif_nombre: int  # L'objectif de personnes à atteindre
    nombre_reel: Optional[int] = None  # Le nombre réel atteint
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = None

class BergerieObjectifCreate(BaseModel):
    bergerie_month: str
    ville: str
    annee: int
    mois_cible: str
    objectif_nombre: int
    nombre_reel: Optional[int] = None

class BergerieContact(BaseModel):
    """Personnes contactées par la bergerie (évangélisation ou autres)"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bergerie_month: str  # "01" à "12"
    ville: str
    nom: str
    prenom: str
    telephone: Optional[str] = None
    date_contact: str  # Date du contact YYYY-MM-DD
    type_contact: str  # "Evangelisation" ou "Autres"
    precision_autres: Optional[str] = None  # Précision si type = "Autres"
    statut: Optional[str] = None  # "Réceptif", "Prière de salut", "Venu à l'église", etc.
    notes: Optional[str] = None
    created_by: str  # ID de l'utilisateur qui a créé
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BergerieContactCreate(BaseModel):
    bergerie_month: str
    ville: str
    nom: str
    prenom: str
    telephone: Optional[str] = None
    date_contact: str
    type_contact: str  # "Evangelisation" ou "Autres"
    precision_autres: Optional[str] = None
    statut: Optional[str] = None
    notes: Optional[str] = None

class BergerieDisciple(BaseModel):
    """Suivi des disciples dans une bergerie"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    visitor_id: str  # ID du visiteur
    bergerie_month: str  # "01" à "12"
    ville: str
    est_disciple: str  # "Oui", "En Cours", "Non"
    date_devenu_disciple: Optional[str] = None
    notes: Optional[str] = None
    updated_by: str
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BergerieDiscipleUpdate(BaseModel):
    est_disciple: str  # "Oui", "En Cours", "Non"
    date_devenu_disciple: Optional[str] = None
    notes: Optional[str] = None


# --- Endpoints Bergerie Objectifs ---

@router.get("/bergerie/objectifs/{ville}/{bergerie_month}")
async def get_bergerie_objectifs(ville: str, bergerie_month: str, current_user: dict = Depends(get_current_user)):
    """Récupérer tous les objectifs d'une bergerie"""
    objectifs = await db.bergerie_objectifs.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).sort("mois_cible", 1).to_list(100)
    return objectifs

@router.post("/bergerie/objectifs")
async def create_bergerie_objectif(objectif: BergerieObjectifCreate, current_user: dict = Depends(get_current_user)):
    """Créer ou mettre à jour un objectif de bergerie"""
    # Vérifier si l'objectif existe déjà pour ce mois_cible
    existing = await db.bergerie_objectifs.find_one({
        "bergerie_month": objectif.bergerie_month,
        "ville": objectif.ville,
        "mois_cible": objectif.mois_cible
    })
    
    if existing:
        # Mettre à jour
        await db.bergerie_objectifs.update_one(
            {"id": existing["id"]},
            {"$set": {
                "objectif_nombre": objectif.objectif_nombre,
                "nombre_reel": objectif.nombre_reel,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        return {"message": "Objectif mis à jour", "id": existing["id"]}
    else:
        # Créer nouveau
        new_objectif = BergerieObjectif(**objectif.model_dump())
        await db.bergerie_objectifs.insert_one(new_objectif.model_dump())
        return {"message": "Objectif créé", "id": new_objectif.id}

@router.put("/bergerie/objectifs/{objectif_id}")
async def update_bergerie_objectif(objectif_id: str, objectif: BergerieObjectifCreate, current_user: dict = Depends(get_current_user)):
    """Mettre à jour un objectif"""
    result = await db.bergerie_objectifs.update_one(
        {"id": objectif_id},
        {"$set": {
            "objectif_nombre": objectif.objectif_nombre,
            "nombre_reel": objectif.nombre_reel,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Objectif non trouvé")
    return {"message": "Objectif mis à jour"}


# --- Endpoints Bergerie Contacts (Évangélisation) ---

@router.get("/bergerie/contacts/{ville}/{bergerie_month}")
async def get_bergerie_contacts(ville: str, bergerie_month: str, current_user: dict = Depends(get_current_user)):
    """Récupérer tous les contacts d'une bergerie"""
    contacts = await db.bergerie_contacts.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).sort("date_contact", -1).to_list(500)
    return contacts

@router.post("/bergerie/contacts")
async def create_bergerie_contact(contact: BergerieContactCreate, current_user: dict = Depends(get_current_user)):
    """Ajouter un nouveau contact"""
    new_contact = BergerieContact(
        **contact.model_dump(),
        created_by=current_user["id"]
    )
    await db.bergerie_contacts.insert_one(new_contact.model_dump())
    return {"message": "Contact ajouté", "id": new_contact.id}

# --- Endpoints Bergerie PUBLICS (sans authentification) ---

@router.get("/bergerie/public/contacts/{ville}/{bergerie_month}")
async def get_bergerie_contacts_public(ville: str, bergerie_month: str):
    """Récupérer tous les contacts d'une bergerie - Public"""
    contacts = await db.bergerie_contacts.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).sort("date_contact", -1).to_list(500)
    return contacts

@router.post("/bergerie/public/contacts")
async def create_bergerie_contact_public(contact: BergerieContactCreate):
    """Ajouter un nouveau contact - Public"""
    new_contact = BergerieContact(
        **contact.model_dump(),
        created_by="public"
    )
    await db.bergerie_contacts.insert_one(new_contact.model_dump())
    return {"message": "Contact ajouté", "id": new_contact.id}

@router.delete("/bergerie/public/contacts/{contact_id}")
async def delete_bergerie_contact_public(contact_id: str):
    """Supprimer un contact - Public"""
    result = await db.bergerie_contacts.delete_one({"id": contact_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact non trouvé")
    return {"message": "Contact supprimé"}

@router.get("/bergerie/public/objectifs/{ville}/{bergerie_month}")
async def get_bergerie_objectifs_public(ville: str, bergerie_month: str):
    """Récupérer tous les objectifs d'une bergerie - Public"""
    objectifs = await db.bergerie_objectifs.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).sort("mois_cible", 1).to_list(100)
    return objectifs

@router.post("/bergerie/public/objectifs")
async def create_bergerie_objectif_public(objectif: BergerieObjectifCreate):
    """Créer ou mettre à jour un objectif - Public"""
    existing = await db.bergerie_objectifs.find_one({
        "bergerie_month": objectif.bergerie_month,
        "ville": objectif.ville,
        "mois_cible": objectif.mois_cible
    })
    
    if existing:
        await db.bergerie_objectifs.update_one(
            {"id": existing["id"]},
            {"$set": {
                "objectif_nombre": objectif.objectif_nombre,
                "nombre_reel": objectif.nombre_reel,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        return {"message": "Objectif mis à jour", "id": existing["id"]}
    else:
        new_objectif = BergerieObjectif(**objectif.model_dump())
        await db.bergerie_objectifs.insert_one(new_objectif.model_dump())
        return {"message": "Objectif créé", "id": new_objectif.id}

@router.put("/bergerie/public/objectifs/{objectif_id}")
async def update_bergerie_objectif_public(objectif_id: str, objectif: BergerieObjectifCreate):
    """Mettre à jour un objectif - Public"""
    result = await db.bergerie_objectifs.update_one(
        {"id": objectif_id},
        {"$set": {
            "objectif_nombre": objectif.objectif_nombre,
            "nombre_reel": objectif.nombre_reel,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Objectif non trouvé")
    return {"message": "Objectif mis à jour"}

@router.post("/bergerie/public/disciples/{visitor_id}")
async def update_bergerie_disciple_public(visitor_id: str, disciple: BergerieDiscipleUpdate):
    """Mettre à jour le statut disciple d'un visiteur - Public"""
    visitor = await db.visitors.find_one({"id": visitor_id})
    if not visitor:
        raise HTTPException(status_code=404, detail="Visiteur non trouvé")
    
    bergerie_month = visitor.get("assigned_month", "").split("-")[1] if visitor.get("assigned_month") else "01"
    ville = visitor.get("city", "")
    
    existing = await db.bergerie_disciples.find_one({"visitor_id": visitor_id})
    
    if existing:
        await db.bergerie_disciples.update_one(
            {"visitor_id": visitor_id},
            {"$set": {
                "est_disciple": disciple.est_disciple,
                "date_devenu_disciple": disciple.date_devenu_disciple,
                "notes": disciple.notes,
                "updated_by": "public",
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
    else:
        new_disciple = BergerieDisciple(
            visitor_id=visitor_id,
            bergerie_month=bergerie_month,
            ville=ville,
            est_disciple=disciple.est_disciple,
            date_devenu_disciple=disciple.date_devenu_disciple,
            notes=disciple.notes,
            updated_by="public"
        )
        await db.bergerie_disciples.insert_one(new_disciple.model_dump())
    
    return {"message": "Statut disciple mis à jour"}

@router.get("/bergerie/public/reproduction/{ville}/{bergerie_month}")
async def get_bergerie_reproduction_data_public(ville: str, bergerie_month: str):
    """Récupérer toutes les données de reproduction d'une bergerie - Public"""
    
    try:
        # Normaliser le mois (toujours 2 chiffres)
        bergerie_month_normalized = bergerie_month.zfill(2) if bergerie_month.isdigit() else "01"
        
        # Calculer month_int de manière sécurisée
        try:
            month_int = int(bergerie_month) if bergerie_month.isdigit() else int(bergerie_month_normalized)
        except (ValueError, TypeError):
            month_int = 1
        
        # Utiliser la MÊME regex que le dashboard pour la cohérence
        regex_pattern = f"-{bergerie_month_normalized}$"
        
        # 1. Récupérer les visiteurs assignés à cette bergerie (même logique que le dashboard)
        # IMPORTANT: Exclure les visiteurs avec tracking_stopped=True pour cohérence avec le dashboard
        visitors = await db.visitors.find(
            {
                "city": ville, 
                "assigned_month": {"$regex": regex_pattern},
                "tracking_stopped": {"$ne": True},
                "deleted": {"$ne": True}
            },
            {"_id": 0}
        ).to_list(500)
        
        # 2. Récupérer les objectifs
        month_patterns = [bergerie_month, bergerie_month_normalized, str(month_int)]
        objectifs = await db.bergerie_objectifs.find(
            {"ville": ville, "bergerie_month": {"$in": month_patterns}},
            {"_id": 0}
        ).sort("mois_cible", 1).to_list(100)
        
        # 3. Récupérer les contacts
        contacts = await db.bergerie_contacts.find(
            {"ville": ville, "bergerie_month": {"$in": month_patterns}},
            {"_id": 0}
        ).sort("date_contact", -1).to_list(500)
        
        # 4. Récupérer les statuts disciples
        disciples = await db.bergerie_disciples.find(
            {"ville": ville, "bergerie_month": {"$in": month_patterns}},
            {"_id": 0}
        ).to_list(500)
        
        # Créer un map pour les statuts disciples
        disciples_map = {d["visitor_id"]: d for d in disciples if d.get("visitor_id")}
        
        # Enrichir les visiteurs avec leur statut disciple
        for visitor in visitors:
            visitor_disciple = disciples_map.get(visitor.get("id", ""), {})
            visitor["est_disciple"] = visitor_disciple.get("est_disciple", "Non")
            visitor["date_devenu_disciple"] = visitor_disciple.get("date_devenu_disciple")
        
        # Calculer les stats
        total_recus = len([v for v in visitors if not v.get("tracking_stopped")])
        total_disciples_oui = len([v for v in visitors if v.get("est_disciple") == "Oui"])
        total_disciples_en_cours = len([v for v in visitors if v.get("est_disciple") == "En Cours"])
        total_evangelises = len([c for c in contacts if c.get("type_contact") == "Evangelisation"])
        
        return {
            "visitors": visitors,
            "objectifs": objectifs,
            "contacts": contacts,
            "stats": {
                "total_recus": total_recus,
                "total_disciples_oui": total_disciples_oui,
                "total_disciples_en_cours": total_disciples_en_cours,
                "total_evangelises": total_evangelises
            }
        }
    except Exception as e:
        print(f"Erreur reproduction bergerie: {e}")
        return {
            "visitors": [],
            "objectifs": [],
            "contacts": [],
            "stats": {
                "total_recus": 0,
                "total_disciples_oui": 0,
                "total_disciples_en_cours": 0,
                "total_evangelises": 0
            }
        }

@router.put("/bergerie/contacts/{contact_id}")
async def update_bergerie_contact(contact_id: str, contact: BergerieContactCreate, current_user: dict = Depends(get_current_user)):
    """Mettre à jour un contact"""
    result = await db.bergerie_contacts.update_one(
        {"id": contact_id},
        {"$set": {
            "nom": contact.nom,
            "prenom": contact.prenom,
            "telephone": contact.telephone,
            "date_contact": contact.date_contact,
            "type_contact": contact.type_contact,
            "precision_autres": contact.precision_autres,
            "statut": contact.statut,
            "notes": contact.notes
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Contact non trouvé")
    return {"message": "Contact mis à jour"}

@router.delete("/bergerie/contacts/{contact_id}")
async def delete_bergerie_contact(contact_id: str, current_user: dict = Depends(get_current_user)):
    """Supprimer un contact"""
    result = await db.bergerie_contacts.delete_one({"id": contact_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact non trouvé")
    return {"message": "Contact supprimé"}


# --- Endpoints Bergerie Disciples ---

@router.get("/bergerie/disciples/{ville}/{bergerie_month}")
async def get_bergerie_disciples(ville: str, bergerie_month: str, current_user: dict = Depends(get_current_user)):
    """Récupérer le statut disciple de tous les visiteurs d'une bergerie"""
    disciples = await db.bergerie_disciples.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).to_list(500)
    return disciples

@router.post("/bergerie/disciples/{visitor_id}")
async def update_bergerie_disciple(visitor_id: str, disciple: BergerieDiscipleUpdate, current_user: dict = Depends(get_current_user)):
    """Mettre à jour le statut disciple d'un visiteur"""
    # Récupérer le visiteur pour avoir son assigned_month
    visitor = await db.visitors.find_one({"id": visitor_id})
    if not visitor:
        raise HTTPException(status_code=404, detail="Visiteur non trouvé")
    
    bergerie_month = visitor.get("assigned_month", "").split("-")[1] if visitor.get("assigned_month") else "01"
    ville = visitor.get("city", "")
    
    # Vérifier si un enregistrement existe déjà
    existing = await db.bergerie_disciples.find_one({"visitor_id": visitor_id})
    
    if existing:
        # Mettre à jour
        await db.bergerie_disciples.update_one(
            {"visitor_id": visitor_id},
            {"$set": {
                "est_disciple": disciple.est_disciple,
                "date_devenu_disciple": disciple.date_devenu_disciple,
                "notes": disciple.notes,
                "updated_by": current_user["id"],
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
    else:
        # Créer nouveau
        new_disciple = BergerieDisciple(
            visitor_id=visitor_id,
            bergerie_month=bergerie_month,
            ville=ville,
            est_disciple=disciple.est_disciple,
            date_devenu_disciple=disciple.date_devenu_disciple,
            notes=disciple.notes,
            updated_by=current_user["id"]
        )
        await db.bergerie_disciples.insert_one(new_disciple.model_dump())
    
    return {"message": "Statut disciple mis à jour"}


# --- Endpoints Stats Bergerie pour Dynamique Évangélisation ---

@router.get("/bergerie/stats/evangelisation/{ville}")
async def get_bergerie_evangelisation_stats(ville: str, current_user: dict = Depends(get_current_user)):
    """Récupérer les statistiques d'évangélisation de toutes les bergeries d'une ville"""
    # Récupérer tous les contacts de type "Evangelisation"
    contacts = await db.bergerie_contacts.find(
        {"ville": ville, "type_contact": "Evangelisation"},
        {"_id": 0}
    ).to_list(1000)
    
    # Grouper par bergerie
    stats_by_bergerie = {}
    month_names = {
        '01': 'Janvier', '02': 'Février', '03': 'Mars', '04': 'Avril',
        '05': 'Mai', '06': 'Juin', '07': 'Juillet', '08': 'Août',
        '09': 'Septembre', '10': 'Octobre', '11': 'Novembre', '12': 'Décembre'
    }
    
    for contact in contacts:
        bergerie_month = contact.get("bergerie_month", "01")
        bergerie_name = f"Bergerie {month_names.get(bergerie_month, bergerie_month)}"
        
        if bergerie_name not in stats_by_bergerie:
            stats_by_bergerie[bergerie_name] = {
                "bergerie_month": bergerie_month,
                "bergerie_name": bergerie_name,
                "total_evangelises": 0,
                "receptifs": 0,
                "priere_salut": 0,
                "venus_eglise": 0
            }
        
        stats_by_bergerie[bergerie_name]["total_evangelises"] += 1
        statut = contact.get("statut", "").lower()
        if "réceptif" in statut or "receptif" in statut:
            stats_by_bergerie[bergerie_name]["receptifs"] += 1
        if "prière" in statut or "salut" in statut:
            stats_by_bergerie[bergerie_name]["priere_salut"] += 1
        if "venu" in statut or "église" in statut or "eglise" in statut:
            stats_by_bergerie[bergerie_name]["venus_eglise"] += 1
    
    # Calculer les totaux
    totals = {
        "total_evangelises": sum(s["total_evangelises"] for s in stats_by_bergerie.values()),
        "receptifs": sum(s["receptifs"] for s in stats_by_bergerie.values()),
        "priere_salut": sum(s["priere_salut"] for s in stats_by_bergerie.values()),
        "venus_eglise": sum(s["venus_eglise"] for s in stats_by_bergerie.values())
    }
    
    return {
        "by_bergerie": list(stats_by_bergerie.values()),
        "totals": totals
    }

@router.get("/bergerie/reproduction/{ville}/{bergerie_month}")
async def get_bergerie_reproduction_data(ville: str, bergerie_month: str, current_user: dict = Depends(get_current_user)):
    """Récupérer toutes les données de reproduction d'une bergerie"""
    
    # 1. Récupérer les visiteurs assignés à cette bergerie
    visitors = await db.visitors.find(
        {"city": ville, "assigned_month": {"$regex": f"-{bergerie_month}$"}, "tracking_stopped": {"$ne": True}, "deleted": {"$ne": True}},
        {"_id": 0}
    ).to_list(500)
    
    # 2. Récupérer les objectifs
    objectifs = await db.bergerie_objectifs.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).sort("mois_cible", 1).to_list(100)
    
    # 3. Récupérer les contacts
    contacts = await db.bergerie_contacts.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).sort("date_contact", -1).to_list(500)
    
    # 4. Récupérer les statuts disciples
    disciples = await db.bergerie_disciples.find(
        {"ville": ville, "bergerie_month": bergerie_month},
        {"_id": 0}
    ).to_list(500)
    
    # Créer un map pour les statuts disciples
    disciples_map = {d["visitor_id"]: d for d in disciples}
    
    # Enrichir les visiteurs avec leur statut disciple
    for visitor in visitors:
        visitor_disciple = disciples_map.get(visitor["id"], {})
        visitor["est_disciple"] = visitor_disciple.get("est_disciple", "Non")
        visitor["date_devenu_disciple"] = visitor_disciple.get("date_devenu_disciple")
    
    # Calculer les stats
    total_recus = len([v for v in visitors if not v.get("tracking_stopped")])
    total_disciples_oui = len([v for v in visitors if v.get("est_disciple") == "Oui"])
    total_disciples_en_cours = len([v for v in visitors if v.get("est_disciple") == "En Cours"])
    total_evangelises = len([c for c in contacts if c.get("type_contact") == "Evangelisation"])
    
    return {
        "visitors": visitors,
        "objectifs": objectifs,
        "contacts": contacts,
        "stats": {
            "total_recus": total_recus,
            "total_disciples_oui": total_disciples_oui,
            "total_disciples_en_cours": total_disciples_en_cours,
            "total_evangelises": total_evangelises
        }
    }

@router.get("/bergerie/list/{ville}")
async def get_bergeries_list(ville: str, current_user: dict = Depends(get_current_user)):
    """Récupérer la liste des 12 bergeries d'une ville avec leurs stats"""
    return await _get_bergeries_list_internal(ville)

@router.get("/bergerie/list-public/{ville}")
async def get_bergeries_list_public(ville: str):
    """Récupérer la liste des 12 bergeries d'une ville - Accès public sans authentification"""
    return await _get_bergeries_list_internal(ville)

async def _get_bergeries_list_internal(ville: str):
    """Fonction interne pour récupérer la liste des bergeries"""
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
            "tracking_stopped": {"$ne": True},
            "deleted": {"$ne": True}
        })
        
        # Récupérer les bergers assignés
        bergers = await db.users.find(
            {
                "city": ville,
                "role": {"$in": ["referent", "berger"]},
                "assigned_month": {"$regex": f"-{month_num}$"}
            },
            {"_id": 0, "id": 1, "username": 1, "promo_name": 1}
        ).to_list(10)
        
        # Nom personnalisé s'il existe
        custom_name = None
        for b in bergers:
            if b.get("promo_name"):
                custom_name = b["promo_name"]
                break
        
        bergeries.append({
            "month_num": month_num,
            "month_name": month_name,
            "nom": custom_name or f"Bergerie {month_name}",
            "total_personnes": visitors_count,
            "bergers": bergers
        })
    
    return bergeries



# ========== BERGERIES - GROUPES DE DISCIPLES ==========

class BergerieDisciple(BaseModel):  # noqa: F811
    """Modèle pour un groupe de disciples"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nom: str
    responsable: str
    ville: str
    membres_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MembreDisciple(BaseModel):
    """Modèle pour un membre d'un groupe de disciples"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bergerie_id: str
    prenom: str
    nom: Optional[str] = ""
    telephone: Optional[str] = ""
    profession: Optional[str] = ""
    est_disciple: str = "Non"  # Non, En Cours, Oui
    informations: List[dict] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ObjectifMultiplication(BaseModel):
    """Modèle pour un objectif de multiplication"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bergerie_id: str
    mois: str
    objectif: int
    reel: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ContactEvangile(BaseModel):
    """Modèle pour un contact évangélisé"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bergerie_id: str
    prenom: str
    nom: Optional[str] = ""
    telephone: Optional[str] = ""
    date: str
    type: str = "Évangélisation"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Liste statique des groupes de disciples (basée sur le Google Sheet)

@router.get("/bergeries-disciples/list")
async def get_bergeries_disciples_list():
    """Récupérer la liste des groupes de disciples - Public"""
    # Récupérer les bergeries depuis la DB
    db_bergeries = await db.bergeries_disciples.find({}, {"_id": 0}).to_list(500)
    
    # Récupérer la liste des bergeries supprimées
    deleted_ids_cursor = await db.deleted_bergeries_disciples.find({}, {"bergerie_id": 1}).to_list(500)
    deleted_ids = {d["bergerie_id"] for d in deleted_ids_cursor}
    
    # Créer un set des IDs existants
    existing_ids = {b["id"] for b in db_bergeries}
    
    # Ajouter les bergeries statiques qui ne sont pas encore dans la DB ET qui n'ont pas été supprimées
    all_bergeries = list(db_bergeries)
    for static in STATIC_BERGERIES_DISCIPLES:
        if static["id"] not in existing_ids and static["id"] not in deleted_ids:
            all_bergeries.append(static)
    
    # Mettre à jour le nombre de membres pour chaque bergerie
    for b in all_bergeries:
        membres_count = await db.membres_disciples.count_documents({"bergerie_id": b["id"]})
        if membres_count > 0:
            b["membres_count"] = membres_count
    
    # Trier par ville puis par nom
    all_bergeries.sort(key=lambda x: (x.get("ville", ""), x.get("nom", "")))
    
    return all_bergeries

@router.post("/bergeries-disciples")
async def create_bergerie_disciple_direct(data: dict):
    """Créer une nouvelle bergerie (endpoint direct)"""
    from uuid import uuid4
    
    bergerie = {
        "id": f"bg-{str(uuid4())[:8]}",
        "nom": data.get("nom", "Nouvelle Bergerie"),
        "responsable": data.get("responsable", ""),
        "ville": data.get("ville", "Dijon"),
        "membres_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Si famille_disciple_id est fourni, l'ajouter
    if data.get("famille_disciple_id"):
        bergerie["famille_disciple_id"] = data.get("famille_disciple_id")
    
    await db.bergeries_disciples.insert_one(bergerie.copy())
    
    return {"id": bergerie["id"], "message": "Bergerie créée avec succès", "bergerie": bergerie}

@router.post("/bergeries-disciples/create")
async def create_bergerie_disciple(data: dict):
    """Créer une nouvelle bergerie manuellement"""
    from uuid import uuid4
    
    bergerie = {
        "id": f"bg-{str(uuid4())[:8]}",
        "nom": data.get("nom", "Nouvelle Bergerie"),
        "responsable": data.get("responsable", ""),
        "ville": data.get("ville", "Dijon"),
        "membres_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Si famille_disciple_id est fourni, l'ajouter
    if data.get("famille_disciple_id"):
        bergerie["famille_disciple_id"] = data.get("famille_disciple_id")
    
    await db.bergeries_disciples.insert_one(bergerie.copy())
    
    # Ne pas retourner _id
    return {"id": bergerie["id"], "message": "Bergerie créée avec succès", "bergerie": bergerie}

@router.get("/bergeries-disciples/{bergerie_id}")
async def get_bergerie_disciple_info(bergerie_id: str):
    """Récupérer les infos d'un groupe de disciples par ID"""
    # D'abord essayer depuis la DB
    bergerie = await db.bergeries_disciples.find_one({"id": bergerie_id}, {"_id": 0})
    
    if bergerie:
        membres_count = await db.membres_disciples.count_documents({"bergerie_id": bergerie_id})
        bergerie["membres_count"] = membres_count
        return bergerie
    
    # Sinon, chercher dans la liste statique
    for b in STATIC_BERGERIES_DISCIPLES:
        if b["id"] == bergerie_id:
            return b
    
    raise HTTPException(status_code=404, detail="Bergerie non trouvée")

@router.put("/bergeries-disciples/{bergerie_id}")
async def update_bergerie_disciple_v2(bergerie_id: str, data: dict):
    """Modifier une bergerie"""
    update_data = {
        "nom": data.get("nom"),
        "responsable": data.get("responsable"),
        "ville": data.get("ville"),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Supprimer les clés None
    update_data = {k: v for k, v in update_data.items() if v is not None}
    
    # D'abord vérifier si la bergerie existe en DB
    existing = await db.bergeries_disciples.find_one({"id": bergerie_id})
    
    if existing:
        # Mettre à jour
        await db.bergeries_disciples.update_one(
            {"id": bergerie_id},
            {"$set": update_data}
        )
    else:
        # C'est une bergerie statique, on la crée en DB pour pouvoir la modifier
        for static_b in STATIC_BERGERIES_DISCIPLES:
            if static_b["id"] == bergerie_id:
                new_bergerie = {**static_b, **update_data, "created_at": datetime.now(timezone.utc).isoformat()}
                new_bergerie.pop("membres", None)  # Ne pas stocker la liste des membres
                await db.bergeries_disciples.insert_one(new_bergerie.copy())
                break
    
    return {"message": "Bergerie modifiée avec succès"}

@router.delete("/bergeries-disciples/{bergerie_id}")
async def delete_bergerie_disciple(bergerie_id: str):
    """Supprimer une bergerie et ses données associées"""
    # Supprimer la bergerie de la DB
    result = await db.bergeries_disciples.delete_one({"id": bergerie_id})
    
    # Marquer comme supprimée pour les bergeries statiques
    # Cela empêche leur réapparition lors du rechargement
    await db.deleted_bergeries_disciples.update_one(
        {"bergerie_id": bergerie_id},
        {"$set": {"bergerie_id": bergerie_id, "deleted_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    
    # Supprimer tous les membres associés
    await db.membres_disciples.delete_many({"bergerie_id": bergerie_id})
    
    # Supprimer les objectifs et contacts associés
    await db.objectifs_multiplication.delete_many({"bergerie_id": bergerie_id})
    await db.contacts_evangile.delete_many({"bergerie_id": bergerie_id})
    
    return {"message": "Bergerie et données associées supprimées"}

@router.get("/bergeries-disciples/{bergerie_id}/membres")
async def get_bergerie_disciples_membres(bergerie_id: str):
    """Récupérer les membres d'un groupe de disciples"""
    membres = await db.membres_disciples.find({"bergerie_id": bergerie_id}, {"_id": 0}).to_list(500)
    
    # Si pas de membres en DB, initialiser depuis les données statiques
    if not membres:
        for static_bergerie in STATIC_BERGERIES_DISCIPLES:
            if static_bergerie["id"] == bergerie_id and "membres" in static_bergerie:
                for prenom in static_bergerie["membres"]:
                    if prenom:  # Ignorer les noms vides
                        membre = {
                            "id": str(uuid.uuid4()),
                            "bergerie_id": bergerie_id,
                            "prenom": prenom,
                            "nom": "",
                            "telephone": "",
                            "profession": "",
                            "est_disciple": "Non",
                            "created_at": datetime.now(timezone.utc).isoformat()
                        }
                        await db.membres_disciples.insert_one(membre.copy())
                        membres.append(membre)
                break
    
    objectifs = await db.objectifs_multiplication.find({"bergerie_id": bergerie_id}, {"_id": 0}).to_list(100)
    contacts = await db.contacts_evangile.find({"bergerie_id": bergerie_id}, {"_id": 0}).to_list(500)
    
    return {
        "membres": membres,
        "objectifs": objectifs,
        "contacts": contacts
    }

@router.post("/bergeries-disciples/{bergerie_id}/membres")
async def add_membre_disciple(bergerie_id: str, membre_data: dict):
    """Ajouter un membre à un groupe de disciples"""
    membre = MembreDisciple(
        bergerie_id=bergerie_id,
        prenom=membre_data.get("prenom", ""),
        nom=membre_data.get("nom", ""),
        telephone=membre_data.get("telephone", ""),
        profession=membre_data.get("profession", ""),
        est_disciple=membre_data.get("est_disciple", "Non")
    )
    
    doc = membre.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    
    await db.membres_disciples.insert_one(doc)
    return {"id": membre.id, "message": "Membre ajouté avec succès"}

@router.put("/bergeries-disciples/membres/{membre_id}")
async def update_membre_disciple(membre_id: str, update_data: dict):
    """Mettre à jour un membre"""
    # Enlever les champs protégés
    protected = ["id", "created_at", "bergerie_id"]
    for field in protected:
        update_data.pop(field, None)
    
    result = await db.membres_disciples.update_one(
        {"id": membre_id},
        {"$set": update_data}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Membre non trouvé")
    
    return {"message": "Membre mis à jour"}

@router.delete("/bergeries-disciples/membres/{membre_id}")
async def delete_membre_disciple(membre_id: str):
    """Supprimer un membre"""
    result = await db.membres_disciples.delete_one({"id": membre_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Membre non trouvé")
    
    return {"message": "Membre supprimé"}

@router.post("/bergeries-disciples/membres/{membre_id}/disciple")
async def update_membre_disciple_status(membre_id: str, status_data: dict):
    """Mettre à jour le statut disciple d'un membre"""
    est_disciple = status_data.get("est_disciple", "Non")
    
    result = await db.membres_disciples.update_one(
        {"id": membre_id},
        {"$set": {"est_disciple": est_disciple}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Membre non trouvé")
    
    return {"message": "Statut mis à jour"}

@router.post("/bergeries-disciples/{bergerie_id}/objectifs")
async def add_objectif_multiplication(bergerie_id: str, objectif_data: dict):
    """Ajouter un objectif de multiplication"""
    objectif = ObjectifMultiplication(
        bergerie_id=bergerie_id,
        mois=objectif_data.get("mois", ""),
        objectif=int(objectif_data.get("objectif", 0)),
        reel=int(objectif_data.get("reel", 0))
    )
    
    doc = objectif.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    
    await db.objectifs_multiplication.insert_one(doc)
    return {"id": objectif.id, "message": "Objectif ajouté"}

@router.post("/bergeries-disciples/{bergerie_id}/contacts")
async def add_contact_evangile(bergerie_id: str, contact_data: dict):
    """Ajouter un contact évangélisé"""
    contact = ContactEvangile(
        bergerie_id=bergerie_id,
        prenom=contact_data.get("prenom", ""),
        nom=contact_data.get("nom", ""),
        telephone=contact_data.get("telephone", ""),
        date=contact_data.get("date", datetime.now(timezone.utc).strftime("%Y-%m-%d")),
        type=contact_data.get("type", "Évangélisation")
    )
    
    doc = contact.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    
    await db.contacts_evangile.insert_one(doc)
    return {"id": contact.id, "message": "Contact ajouté"}



# ==================== CONTACTS ÉVANGÉLISATION POUR BERGERIES (REPRODUCTION) ====================

@router.get("/bergeries-disciples/{bergerie_id}/evangelisation-contacts")
async def get_bergerie_evangelisation_contacts(bergerie_id: str):
    """Récupérer les contacts évangélisation d'une bergerie (depuis les remontées)"""
    # Récupérer depuis bergerie_disciple_contacts
    contacts = await db.bergerie_disciple_contacts.find(
        {"bergerie_id": bergerie_id},
        {"_id": 0}
    ).to_list(500)
    
    # Trier par date décroissante
    contacts.sort(key=lambda x: x.get("date_contact", ""), reverse=True)
    
    return contacts


@router.put("/bergeries-disciples/evangelisation-contacts/{contact_id}")
async def update_evangelisation_contact(contact_id: str, update_data: dict):
    """Mettre à jour un contact (notamment le champ arrive_eglise)"""
    update_fields = {}
    
    if "arrive_eglise" in update_data:
        update_fields["arrive_eglise"] = update_data["arrive_eglise"]
    if "commentaire" in update_data:
        update_fields["commentaire"] = update_data["commentaire"]
    
    if update_fields:
        update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db.bergerie_disciple_contacts.update_one(
            {"id": contact_id},
            {"$set": update_fields}
        )
    
    return {"message": "Contact mis à jour"}


@router.delete("/bergeries-disciples/evangelisation-contacts/{contact_id}")
async def delete_evangelisation_contact(contact_id: str):
    """Supprimer un contact"""
    result = await db.bergerie_disciple_contacts.delete_one({"id": contact_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact non trouvé")
    return {"message": "Contact supprimé"}



# ==================== KPI POUR MEMBRES BERGERIES ====================

@router.post("/bergeries-disciples/membres/{membre_id}/kpi")
async def save_membre_kpi(membre_id: str, kpi: KPIDiscipolatEntry):
    """Enregistrer les KPIs pour un membre de bergerie (PUBLIC - pas de connexion requise)"""
    score = calculate_kpi_score(kpi.model_dump())
    level = get_discipolat_level(score)
    
    kpi_data = {
        "membre_id": membre_id,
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
    
    await db.kpi_membres_bergerie.update_one(
        {"membre_id": membre_id, "mois": kpi.mois},
        {"$set": kpi_data},
        upsert=True
    )
    
    # Mettre à jour le membre avec le score moyen
    all_kpis = await db.kpi_membres_bergerie.find({"membre_id": membre_id}, {"_id": 0}).to_list(100)
    if all_kpis:
        avg_score = sum(k.get("score", 0) for k in all_kpis) / len(all_kpis)
        avg_level = get_discipolat_level(avg_score)
        await db.membres_disciples.update_one(
            {"id": membre_id},
            {"$set": {"discipolat_score": round(avg_score, 1), "discipolat_level": avg_level}}
        )
    
    return {"message": "KPI saved successfully", "score": score, "level": level}


@router.get("/bergeries-disciples/membres/{membre_id}/kpi")
async def get_membre_kpis(membre_id: str):
    """Récupérer tous les KPIs d'un membre de bergerie"""
    kpis = await db.kpi_membres_bergerie.find(
        {"membre_id": membre_id}, {"_id": 0}
    ).sort("mois", -1).to_list(100)
    
    avg_score = 0
    avg_level = "Non classé"
    if kpis:
        avg_score = round(sum(k.get("score", 0) for k in kpis) / len(kpis), 1)
        avg_level = get_discipolat_level(avg_score)
    
    # Vérifier statut manuel
    membre = await db.membres_disciples.find_one({"id": membre_id}, {"_id": 0, "manual_discipolat_status": 1})
    manual_status = membre.get("manual_discipolat_status") if membre else None
    
    return {
        "kpis": kpis,
        "average_score": avg_score,
        "average_level": avg_level,
        "manual_status": manual_status,
        "weights": KPI_WEIGHTS
    }


@router.get("/bergeries-disciples/membres/{membre_id}/kpi/{mois}")
async def get_membre_kpi_for_month(membre_id: str, mois: str):
    """Récupérer le KPI d'un membre pour un mois spécifique (PUBLIC)"""
    kpi = await db.kpi_membres_bergerie.find_one(
        {"membre_id": membre_id, "mois": mois}, {"_id": 0}
    )
    
    if not kpi:
        return {
            "membre_id": membre_id,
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


@router.post("/bergeries-disciples/membres/{membre_id}/manual-status")
async def update_membre_manual_status(membre_id: str, data: ManualStatusUpdate):
    """Définir un statut manuel pour un membre de bergerie (PUBLIC)"""
    await db.membres_disciples.update_one(
        {"id": membre_id},
        {"$set": {
            "manual_discipolat_status": data.manual_status,
            "manual_discipolat_commentaire": data.manual_commentaire,
            "manual_status_updated_at": datetime.now(timezone.utc).isoformat(),
            "manual_status_updated_by": "public"
        }}
    )
    
    return {"message": "Manual status updated successfully"}



# ==================== COMPTES RENDUS BERGERIE ROUTES ====================

@router.post("/comptes-rendus/bergerie")
async def create_compte_rendu_bergerie(data: CompteRenduBergerieCreate):
    """Créer un nouveau compte rendu pour une bergerie"""
    try:
        compte_rendu = CompteRenduBergerie(
            **data.dict(),
            created_by="bergerie"
        )
        
        await db.comptes_rendus_bergerie.insert_one(compte_rendu.dict())
        
        return {"message": "Compte rendu créé avec succès", "id": compte_rendu.id}
    except Exception as e:
        logger.error(f"Error creating compte rendu: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/comptes-rendus/bergerie")
async def get_comptes_rendus_bergerie(
    ville: Optional[str] = None,
    semaine: Optional[int] = None,
    annee: Optional[int] = None,
    type_bergerie: Optional[str] = None,
    bergerie_id: Optional[str] = None,
    date_debut: Optional[str] = None,
    date_fin: Optional[str] = None,
    statut_presence: Optional[str] = None,
    date_exact: Optional[str] = None
):
    """Récupérer les comptes rendus avec filtres"""
    try:
        query = {}
        
        if ville:
            query["ville"] = ville
        if semaine:
            query["semaine"] = semaine
        if annee:
            query["annee"] = annee
        if type_bergerie:
            query["type_bergerie"] = type_bergerie
        if bergerie_id:
            query["bergerie_id"] = bergerie_id
        if statut_presence:
            query["statut_presence"] = statut_presence
        if date_exact:
            query["date_compte_rendu"] = date_exact
        elif date_debut or date_fin:
            if date_debut:
                query["date_compte_rendu"] = {"$gte": date_debut}
            if date_fin:
                if "date_compte_rendu" in query:
                    query["date_compte_rendu"]["$lte"] = date_fin
                else:
                    query["date_compte_rendu"] = {"$lte": date_fin}
        
        comptes_rendus = await db.comptes_rendus_bergerie.find(query, {"_id": 0}).sort("date_compte_rendu", -1).to_list(1000)
        
        return comptes_rendus
    except Exception as e:
        logger.error(f"Error getting comptes rendus: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/comptes-rendus/bergerie/{cr_id}")
async def get_compte_rendu_bergerie(
    cr_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Récupérer un compte rendu spécifique"""
    compte_rendu = await db.comptes_rendus_bergerie.find_one({"id": cr_id}, {"_id": 0})
    if not compte_rendu:
        raise HTTPException(status_code=404, detail="Compte rendu non trouvé")
    return compte_rendu

@router.put("/comptes-rendus/bergerie/{cr_id}")
async def update_compte_rendu_bergerie(
    cr_id: str,
    data: CompteRenduBergerieCreate,
    current_user: dict = Depends(get_current_user)
):
    """Modifier un compte rendu existant"""
    try:
        update_data = data.dict()
        update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
        
        result = await db.comptes_rendus_bergerie.update_one(
            {"id": cr_id},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Compte rendu non trouvé")
        
        return {"message": "Compte rendu mis à jour avec succès"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating compte rendu: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/comptes-rendus/bergerie/{cr_id}")
async def delete_compte_rendu_bergerie(
    cr_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Supprimer un compte rendu"""
    result = await db.comptes_rendus_bergerie.delete_one({"id": cr_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Compte rendu non trouvé")
    return {"message": "Compte rendu supprimé avec succès"}

@router.get("/comptes-rendus/bergerie/stats/resume")
async def get_comptes_rendus_stats(
    ville: Optional[str] = None,
    annee: Optional[int] = None,
    current_user: dict = Depends(get_current_user)
):
    """Récupérer les statistiques agrégées des comptes rendus"""
    try:
        query = {}
        if ville:
            query["ville"] = ville
        if annee:
            query["annee"] = annee
        
        pipeline = [
            {"$match": query},
            {"$group": {
                "_id": {
                    "type_bergerie": "$type_bergerie",
                    "semaine": "$semaine"
                },
                "total_pers_culte": {"$sum": "$nbre_pers_culte"},
                "total_sorties_evangelisation": {"$sum": "$nbre_sorties_evangelisation"},
                "total_priere_matin": {"$sum": "$stats_priere_matin"},
                "total_priere_midi": {"$sum": "$stats_priere_midi"},
                "total_priere_soir": {"$sum": "$stats_priere_soir"},
                "total_participation": {"$sum": "$participation_reunion_bergerie"},
                "count": {"$sum": 1}
            }},
            {"$sort": {"_id.semaine": 1}}
        ]
        
        stats = await db.comptes_rendus_bergerie.aggregate(pipeline).to_list(100)
        return stats
    except Exception as e:
        logger.error(f"Error getting comptes rendus stats: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


