"""New FI Module routes"""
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

# ==================== NOUVEAU MODULE FAMILLES D'IMPACT ====================

# Modèles pour le nouveau module FI
class FIRecensementData(BaseModel):
    ville: str
    nom: str
    adresse: str
    pilotes: List[dict]  # [{nom, prenom, telephone}]
    nombre_membres: int
    membres: List[dict]  # [{nom, prenom, telephone}]
    photos: Optional[List[str]] = []
    tranche_age: Optional[str] = None
    horaires: Optional[str] = None

class FIPresenceData(BaseModel):
    fi_id: str
    date: str
    presents: List[str]  # Liste des membre_ids présents
    nouveaux: Optional[List[dict]] = []  # [{nom, prenom, telephone}]

class FIMembreAdd(BaseModel):
    fi_id: str
    nom: str
    prenom: str
    telephone: Optional[str] = None

class FIUpdate(BaseModel):
    nom: Optional[str] = None
    adresse: Optional[str] = None
    horaires: Optional[str] = None
    tranche_age: Optional[str] = None
    photos: Optional[List[str]] = None
    pilotes: Optional[List[dict]] = None

# GET - Liste des FI par ville (PUBLIC)
@router.get("/fi-module/villes/{ville}/familles")
async def get_fi_by_ville(ville: str):
    """Récupère toutes les FI d'une ville avec leurs stats"""
    try:
        fis = await db.familles_impact.find({"ville": ville}, {"_id": 0}).to_list(length=None)
        
        # Enrichir avec le nombre de membres et pilotes
        enriched_fis = []
        for fi in fis:
            fi_id = fi.get("id")
            
            # Compter les membres
            membres_count = await db.fi_membres.count_documents({"fi_id": fi_id})
            
            # Récupérer les pilotes
            pilotes = await db.fi_pilotes.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
            
            enriched_fis.append({
                **fi,
                "membres_count": membres_count,
                "pilotes": pilotes
            })
        
        # KPIs
        total_membres = sum(f["membres_count"] for f in enriched_fis)
        
        return {
            "ville": ville,
            "familles": enriched_fis,
            "kpis": {
                "nombre_fi": len(enriched_fis),
                "total_membres": total_membres
            }
        }
    except Exception as e:
        logger.error(f"Erreur get_fi_by_ville: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Détail d'une FI (PUBLIC)
@router.get("/fi-module/familles/{fi_id}")
async def get_fi_detail(fi_id: str):
    """Récupère les détails d'une FI avec membres, pilotes, et historique"""
    try:
        fi = await db.familles_impact.find_one({"id": fi_id}, {"_id": 0})
        if not fi:
            raise HTTPException(status_code=404, detail="FI non trouvée")
        
        # Récupérer les membres
        membres = await db.fi_membres.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
        
        # Récupérer les pilotes
        pilotes = await db.fi_pilotes.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
        
        # Récupérer les présences récentes
        presences = await db.fi_presences.find(
            {"fi_id": fi_id}, 
            {"_id": 0}
        ).sort("date", -1).to_list(50)
        
        return {
            **fi,
            "membres": membres,
            "pilotes": pilotes,
            "presences": presences
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur get_fi_detail: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# POST - Recensement d'une nouvelle FI (PUBLIC)
@router.post("/fi-module/recensement")
async def recensement_fi(data: FIRecensementData):
    """Crée une nouvelle FI via le formulaire de recensement public"""
    try:
        fi_id = str(uuid.uuid4())
        
        # Géocoder l'adresse
        latitude, longitude = None, None
        try:
            import httpx
            async with httpx.AsyncClient() as client:
                geo_response = await client.get(
                    f"https://nominatim.openstreetmap.org/search",
                    params={"q": data.adresse, "format": "json", "limit": 1},
                    headers={"User-Agent": "ChurchApp/1.0"}
                )
                geo_data = geo_response.json()
                if geo_data:
                    latitude = float(geo_data[0]["lat"])
                    longitude = float(geo_data[0]["lon"])
        except Exception as e:
            logger.warning(f"Géocodage échoué: {str(e)}")
        
        # Créer la FI
        fi_doc = {
            "id": fi_id,
            "nom": data.nom,
            "ville": data.ville,
            "adresse": data.adresse,
            "horaires": data.horaires or "Jeudi 19h-21h",
            "tranche_age": data.tranche_age,
            "photos": data.photos or [],
            "latitude": latitude,
            "longitude": longitude,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "source": "recensement"
        }
        await db.familles_impact.insert_one(fi_doc)
        
        # Ajouter les pilotes
        for pilote in data.pilotes:
            pilote_doc = {
                "id": str(uuid.uuid4()),
                "fi_id": fi_id,
                "nom": pilote.get("nom", ""),
                "prenom": pilote.get("prenom", ""),
                "telephone": pilote.get("telephone", ""),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.fi_pilotes.insert_one(pilote_doc)
        
        # Ajouter les membres
        for membre in data.membres:
            membre_doc = {
                "id": str(uuid.uuid4()),
                "fi_id": fi_id,
                "nom": membre.get("nom", ""),
                "prenom": membre.get("prenom", ""),
                "telephone": membre.get("telephone", ""),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.fi_membres.insert_one(membre_doc)
        
        return {"success": True, "fi_id": fi_id, "message": "FI créée avec succès"}
    except Exception as e:
        logger.error(f"Erreur recensement_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Toutes les FI (pour recherche globale)
@router.get("/fi-module/toutes")
async def get_toutes_fi():
    """Récupère toutes les FI de toutes les villes"""
    try:
        fis = await db.familles_impact.find({}, {"_id": 0, "id": 1, "nom": 1, "adresse": 1, "ville": 1}).to_list(length=None)
        return {"familles": fis, "total": len(fis)}
    except Exception as e:
        logger.error(f"Erreur get_toutes_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# POST - Enregistrer les présences (PUBLIC)
@router.post("/fi-module/presences")
async def enregistrer_presences(data: FIPresenceData):
    """Enregistre les présences d'une réunion FI"""
    try:
        presence_id = str(uuid.uuid4())
        
        # Créer l'enregistrement de présence
        presence_doc = {
            "id": presence_id,
            "fi_id": data.fi_id,
            "date": data.date,
            "presents": data.presents,
            "nombre_presents": len(data.presents),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.fi_presences.insert_one(presence_doc)
        
        # Ajouter les nouveaux membres si présents
        for nouveau in data.nouveaux:
            membre_doc = {
                "id": str(uuid.uuid4()),
                "fi_id": data.fi_id,
                "nom": nouveau.get("nom", ""),
                "prenom": nouveau.get("prenom", ""),
                "telephone": nouveau.get("telephone", ""),
                "created_at": datetime.now(timezone.utc).isoformat(),
                "source": "nouveau_presence"
            }
            await db.fi_membres.insert_one(membre_doc)
            
            # Ajouter ce nouveau à la liste des présents
            presence_doc["presents"].append(membre_doc["id"])
        
        # Mettre à jour le nombre de présents si nouveaux ajoutés
        if data.nouveaux:
            await db.fi_presences.update_one(
                {"id": presence_id},
                {"$set": {"presents": presence_doc["presents"], "nombre_presents": len(presence_doc["presents"])}}
            )
        
        return {"success": True, "presence_id": presence_id}
    except Exception as e:
        logger.error(f"Erreur enregistrer_presences: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# POST - Ajouter un membre à une FI
@router.post("/fi-module/membres")
async def ajouter_membre_fi(data: FIMembreAdd):
    """Ajoute un membre à une FI"""
    try:
        membre_doc = {
            "id": str(uuid.uuid4()),
            "fi_id": data.fi_id,
            "nom": data.nom,
            "prenom": data.prenom,
            "telephone": data.telephone or "",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.fi_membres.insert_one(membre_doc)
        # Exclure _id de la réponse
        membre_doc.pop("_id", None)
        return {"success": True, "membre": membre_doc}
    except Exception as e:
        logger.error(f"Erreur ajouter_membre_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# PUT - Modifier une FI
@router.put("/fi-module/familles/{fi_id}")
async def modifier_fi(fi_id: str, data: FIUpdate):
    """Modifie les informations d'une FI"""
    try:
        update_data = {k: v for k, v in data.model_dump().items() if v is not None}
        
        if not update_data:
            return {"success": True, "message": "Aucune modification"}
        
        # Si pilotes fournis, mettre à jour séparément
        if "pilotes" in update_data:
            # Supprimer anciens pilotes
            await db.fi_pilotes.delete_many({"fi_id": fi_id})
            # Ajouter nouveaux
            for pilote in update_data.pop("pilotes"):
                pilote_doc = {
                    "id": str(uuid.uuid4()),
                    "fi_id": fi_id,
                    "nom": pilote.get("nom", ""),
                    "prenom": pilote.get("prenom", ""),
                    "telephone": pilote.get("telephone", ""),
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                await db.fi_pilotes.insert_one(pilote_doc)
        
        # Regéocoder si adresse modifiée
        if "adresse" in update_data:
            try:
                import httpx
                async with httpx.AsyncClient() as client:
                    geo_response = await client.get(
                        f"https://nominatim.openstreetmap.org/search",
                        params={"q": update_data["adresse"], "format": "json", "limit": 1},
                        headers={"User-Agent": "ChurchApp/1.0"}
                    )
                    geo_data = geo_response.json()
                    if geo_data:
                        update_data["latitude"] = float(geo_data[0]["lat"])
                        update_data["longitude"] = float(geo_data[0]["lon"])
            except Exception as e:
                logger.warning(f"Géocodage échoué lors de la mise à jour: {str(e)}")
        
        if update_data:
            await db.familles_impact.update_one({"id": fi_id}, {"$set": update_data})
        
        return {"success": True, "message": "FI mise à jour"}
    except Exception as e:
        logger.error(f"Erreur modifier_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# POST - Ajouter un pilote à une FI
@router.post("/fi-module/familles/{fi_id}/pilotes")
async def ajouter_pilote_fi(fi_id: str, pilote: dict = Body(...)):
    """Ajoute un pilote à une FI"""
    try:
        pilote_doc = {
            "id": str(uuid.uuid4()),
            "fi_id": fi_id,
            "nom": pilote.get("nom", ""),
            "prenom": pilote.get("prenom", ""),
            "telephone": pilote.get("telephone", ""),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.fi_pilotes.insert_one(pilote_doc)
        # Exclure _id de la réponse
        pilote_doc.pop("_id", None)
        return {"success": True, "pilote": pilote_doc}
    except Exception as e:
        logger.error(f"Erreur ajouter_pilote_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Historique des présences d'un membre
@router.get("/fi-module/membres/{membre_id}/presences")
async def get_membre_presences(membre_id: str):
    """Récupère l'historique des présences d'un membre"""
    try:
        # Trouver toutes les présences où ce membre était présent
        presences = await db.fi_presences.find(
            {"presents": membre_id},
            {"_id": 0, "date": 1, "fi_id": 1}
        ).sort("date", -1).to_list(length=None)
        
        return {"membre_id": membre_id, "presences": presences}
    except Exception as e:
        logger.error(f"Erreur get_membre_presences: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# DELETE - Supprimer une FI et ses données associées
@router.delete("/fi-module/familles/{fi_id}")
async def delete_fi(fi_id: str):
    """Supprime une FI et toutes ses données associées (membres, présences, pilotes)"""
    try:
        # Vérifier que la FI existe
        fi = await db.familles_impact.find_one({"id": fi_id})
        if not fi:
            raise HTTPException(status_code=404, detail="FI non trouvée")
        
        # Supprimer les membres associés
        await db.fi_membres.delete_many({"fi_id": fi_id})
        
        # Supprimer les pilotes associés
        await db.fi_pilotes.delete_many({"fi_id": fi_id})
        
        # Supprimer les présences associées
        await db.fi_presences.delete_many({"fi_id": fi_id})
        
        # Supprimer la FI elle-même
        await db.familles_impact.delete_one({"id": fi_id})
        
        return {"success": True, "message": "FI supprimée avec succès"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur delete_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Dashboard FI avec stats
@router.get("/fi-module/dashboard")
async def get_fi_dashboard(ville: Optional[str] = None):
    """Dashboard avec stats globales FI"""
    try:
        fi_query = {"ville": ville} if ville else {}
        fis = await db.familles_impact.find(fi_query, {"_id": 0}).to_list(length=None)
        
        # Stats par FI
        stats_par_fi = []
        for fi in fis:
            fi_id = fi.get("id")
            membres_count = await db.fi_membres.count_documents({"fi_id": fi_id})
            
            # Calculer taux de présence moyen
            presences = await db.fi_presences.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
            taux_moyen = 0
            total_presents = 0
            if presences and membres_count > 0:
                total_presents = sum(p.get("nombre_presents", 0) for p in presences)
                taux_moyen = round((total_presents / (len(presences) * membres_count)) * 100, 1) if len(presences) > 0 else 0
            
            stats_par_fi.append({
                "fi_id": fi_id,
                "nom": fi.get("nom"),
                "ville": fi.get("ville"),
                "membres_count": membres_count,
                "nb_reunions": len(presences),
                "total_presents": total_presents,
                "taux_presence_moyen": taux_moyen
            })
        
        # Stats globales
        total_fi = len(fis)
        total_membres = sum(s["membres_count"] for s in stats_par_fi)
        taux_global = round(sum(s["taux_presence_moyen"] for s in stats_par_fi) / total_fi, 1) if total_fi > 0 else 0
        
        return {
            "stats_globales": {
                "nombre_fi": total_fi,
                "total_membres": total_membres,
                "taux_presence_moyen": taux_global
            },
            "stats_par_fi": stats_par_fi,
            "villes": list(set(fi.get("ville") for fi in fis))
        }
    except Exception as e:
        logger.error(f"Erreur get_fi_dashboard: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Stats mensuelles FI pour graphiques
@router.get("/fi-module/stats-mensuelles")
async def get_fi_stats_mensuelles(ville: Optional[str] = None, fi_id: Optional[str] = None):
    """Statistiques mensuelles pour les graphiques du dashboard"""
    try:
        fi_query = {}
        if ville:
            fi_query["ville"] = ville
        if fi_id:
            fi_query["id"] = fi_id
            
        fis = await db.familles_impact.find(fi_query, {"_id": 0, "id": 1, "nom": 1, "created_at": 1}).to_list(length=None)
        
        # Récupérer les IDs des FI
        fi_ids = [fi.get("id") for fi in fis]
        
        # Stats FI par mois (nombre de FI créées)
        fi_par_mois = {}
        membres_par_mois = {}
        presences_par_mois = {}
        
        # Initialiser les 12 mois
        mois_noms = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"]
        for i in range(1, 13):
            fi_par_mois[i] = 0
            membres_par_mois[i] = 0
            presences_par_mois[i] = 0
        
        # Compter les FI créées par mois
        for fi in fis:
            created_at = fi.get("created_at", "")
            if created_at:
                try:
                    if isinstance(created_at, str):
                        date_obj = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                    else:
                        date_obj = created_at
                    mois = date_obj.month
                    fi_par_mois[mois] += 1
                except Exception:
                    pass
        
        # Compter les membres créés par mois
        membres_query = {"fi_id": {"$in": fi_ids}} if fi_ids else {}
        if fi_id:
            membres_query = {"fi_id": fi_id}
        membres = await db.fi_membres.find(membres_query, {"_id": 0, "created_at": 1}).to_list(length=None)
        
        for membre in membres:
            created_at = membre.get("created_at", "")
            if created_at:
                try:
                    if isinstance(created_at, str):
                        date_obj = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                    else:
                        date_obj = created_at
                    mois = date_obj.month
                    membres_par_mois[mois] += 1
                except Exception:
                    pass
        
        # Compter les présences par mois
        presences_query = {"fi_id": {"$in": fi_ids}} if fi_ids else {}
        if fi_id:
            presences_query = {"fi_id": fi_id}
        presences = await db.fi_presences.find(presences_query, {"_id": 0, "date": 1, "nombre_presents": 1}).to_list(length=None)
        
        for presence in presences:
            date_str = presence.get("date", "")
            if date_str:
                try:
                    date_obj = datetime.strptime(date_str, "%Y-%m-%d")
                    mois = date_obj.month
                    presences_par_mois[mois] += presence.get("nombre_presents", 0)
                except Exception:
                    pass
        
        # Formater les données pour les graphiques
        stats_mensuelles = []
        for i in range(1, 13):
            stats_mensuelles.append({
                "mois": mois_noms[i-1],
                "mois_num": i,
                "nb_fi": fi_par_mois[i],
                "nb_membres": membres_par_mois[i],
                "nb_presents": presences_par_mois[i]
            })
        
        # Liste des FI pour le filtre
        liste_fi = [{"id": fi.get("id"), "nom": fi.get("nom")} for fi in fis]
        
        return {
            "stats_mensuelles": stats_mensuelles,
            "liste_fi": liste_fi
        }
    except Exception as e:
        logger.error(f"Erreur get_fi_stats_mensuelles: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Présences par date avec stats détaillées (pour Dashboard et PDF)
@router.get("/fi-module/presences/date/{date}")
async def get_presences_by_date(date: str, fi_id: Optional[str] = None, ville: Optional[str] = None):
    """Récupère les présences pour une date donnée avec stats détaillées"""
    try:
        query = {"date": date}
        if fi_id:
            query["fi_id"] = fi_id
        
        presences = await db.fi_presences.find(query, {"_id": 0}).to_list(length=None)
        
        # Enrichir avec les noms des membres présents et les nouveaux
        enriched = []
        total_presents = 0
        total_absents = 0
        total_nouveaux = 0
        fi_avec_nouveaux = []
        
        for p in presences:
            fi = await db.familles_impact.find_one({"id": p["fi_id"]}, {"_id": 0, "nom": 1, "ville": 1})
            
            # Filtrer par ville si demandé
            if ville and fi and fi.get("ville", "").lower() != ville.lower():
                continue
            
            # Compter les membres de cette FI
            membres_fi = await db.fi_membres.count_documents({"fi_id": p["fi_id"]})
            
            # Membres présents
            membres_presents = []
            for membre_id in p.get("presents", []):
                membre = await db.fi_membres.find_one({"id": membre_id}, {"_id": 0, "nom": 1, "prenom": 1})
                if membre:
                    membres_presents.append(f"{membre.get('prenom', '')} {membre.get('nom', '')}")
            
            # Nouveaux membres mentionnés
            nouveaux = p.get("nouveaux", [])
            nb_presents = p.get("nombre_presents", len(p.get("presents", [])))
            nb_absents = membres_fi - nb_presents if membres_fi > nb_presents else 0
            
            total_presents += nb_presents
            total_absents += nb_absents
            total_nouveaux += len(nouveaux)
            
            if nouveaux:
                fi_avec_nouveaux.append({
                    "fi_nom": fi.get("nom") if fi else "Inconnue",
                    "nouveaux": nouveaux
                })
            
            enriched.append({
                **p,
                "fi_nom": fi.get("nom") if fi else "Inconnue",
                "fi_ville": fi.get("ville") if fi else "",
                "membres_total": membres_fi,
                "membres_presents": membres_presents,
                "nombre_presents": nb_presents,
                "nombre_absents": nb_absents,
                "nouveaux": nouveaux
            })
        
        # Stats globales pour la date
        fis_concernees = len(enriched)
        total_membres = sum(e["membres_total"] for e in enriched)
        
        return {
            "date": date,
            "presences": enriched,
            "stats": {
                "nombre_fi": fis_concernees,
                "total_membres": total_membres,
                "total_presents": total_presents,
                "total_absents": total_absents,
                "total_nouveaux": total_nouveaux,
                "fi_avec_nouveaux": fi_avec_nouveaux
            }
        }
    except Exception as e:
        logger.error(f"Erreur get_presences_by_date: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# GET - Toutes les FI pour la carte (PUBLIC enrichi)
@router.get("/fi-module/carte")
async def get_fi_carte():
    """Récupère toutes les FI avec infos complètes pour la carte interactive"""
    try:
        fis = await db.familles_impact.find(
            {"latitude": {"$exists": True, "$ne": None}},
            {"_id": 0}
        ).to_list(length=None)
        
        enriched_fis = []
        for fi in fis:
            fi_id = fi.get("id")
            
            # Récupérer les pilotes
            pilotes = await db.fi_pilotes.find({"fi_id": fi_id}, {"_id": 0}).to_list(length=None)
            
            # Compter les membres
            membres_count = await db.fi_membres.count_documents({"fi_id": fi_id})
            
            enriched_fis.append({
                "id": fi_id,
                "nom": fi.get("nom"),
                "ville": fi.get("ville"),
                "adresse": fi.get("adresse"),
                "latitude": fi.get("latitude"),
                "longitude": fi.get("longitude"),
                "horaires": fi.get("horaires", fi.get("heure_debut", "19h") + " - " + fi.get("heure_fin", "21h")),
                "tranche_age": fi.get("tranche_age"),
                "photos": fi.get("photos", []),
                "pilotes": pilotes,
                "membres_count": membres_count
            })
        
        return {"familles": enriched_fis}
    except Exception as e:
        logger.error(f"Erreur get_fi_carte: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# DELETE - Supprimer un membre
@router.delete("/fi-module/membres/{membre_id}")
async def supprimer_membre_fi(membre_id: str):
    """Supprime un membre d'une FI"""
    try:
        result = await db.fi_membres.delete_one({"id": membre_id})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Membre non trouvé")
        return {"success": True, "message": "Membre supprimé"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur supprimer_membre_fi: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


