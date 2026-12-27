import asyncio
from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
import os
import logging
import warnings
import uuid
from pathlib import Path

from utils.database import db, client


# Suppress warnings
warnings.filterwarnings('ignore', message='.*bcrypt.*')
warnings.filterwarnings('ignore', category=DeprecationWarning)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Create the main app
app = FastAPI()

# CORS configuration - Production domains explicitly listed
production_origins = [
    "https://mychurchiccapp.com",
    "https://www.mychurchiccapp.com",
    "https://italian-church-app.emergent.host",
    "https://upload-ui-polish.preview.emergentagent.com",
    "http://localhost:3000",
    "http://localhost:8001",
]

cors_origins_env = os.environ.get('CORS_ORIGINS', '')
if cors_origins_env:
    additional_origins = [o.strip() for o in cors_origins_env.split(',') if o.strip()]
    production_origins.extend(additional_origins)

cors_origins = list(set(production_origins))


class DynamicCORSMiddleware(BaseHTTPMiddleware):
    """Middleware CORS personnalis\u00e9 qui accepte dynamiquement l'origine de la requ\u00eate."""
    async def dispatch(self, request: Request, call_next):
        origin = request.headers.get("origin", "")
        if not origin:
            origin = "*"

        if request.method == "OPTIONS":
            response = Response(status_code=200)
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Requested-With, Accept, Origin, Range, If-None-Match, Cache-Control"
            if origin != "*":
                response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Max-Age"] = "86400"
            response.headers["Access-Control-Expose-Headers"] = "Content-Range, Accept-Ranges, Content-Length, Content-Type"
            return response

        response = await call_next(request)
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Requested-With, Accept, Origin, Range, If-None-Match, Cache-Control"
        if origin != "*":
            response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Expose-Headers"] = "Content-Range, Accept-Ranges, Content-Length, Content-Type"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
        return response


app.add_middleware(DynamicCORSMiddleware)


@app.middleware("http")
async def docstore_request_cache(request: Request, call_next):
    from fastapi.responses import JSONResponse
    from utils.docstore import start_request_cache, end_request_cache, entrer_espace, sortir_espace, prefixe_eglise
    from utils.eglises import PRINCIPALE, resoudre_requete
    from routers.journal import journaliser_requete
    token = start_request_cache()
    espace = None
    try:
        # Église servie par la requête : l'église d'origine garde ses tables, les autres ont les leurs
        chemin = request.url.path
        if chemin.startswith("/api/") and not chemin.startswith("/api/hyper/") and request.method != "OPTIONS":
            code, refus = await resoudre_requete(request)
            if refus:
                return JSONResponse(status_code=403, content={"detail": refus})
            espace = entrer_espace(prefixe_eglise(None if code == PRINCIPALE else code))
            # Niveaux d'accès : anciens comptes, modules des STARS, accès communs coupés
            from utils.auth import read_gate
            from utils.niveaux import controler_requete
            auth = request.headers.get("authorization", "")
            payload = read_gate(auth[7:], "session") if auth.lower().startswith("bearer ") else None
            refus_niveau = await controler_requete(request, payload)
            if refus_niveau:
                return JSONResponse(status_code=refus_niveau[0], content={"detail": refus_niveau[1]})
        try:
            response = await call_next(request)
        except Exception:
            await journaliser_requete(request, 500)
            raise
        await journaliser_requete(request, response.status_code)
        return response
    finally:
        if espace is not None:
            sortir_espace(espace)
        end_request_cache(token)

# Configure logging
logging.basicConfig(
    level=logging.ERROR,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
logging.getLogger("uvicorn.access").setLevel(logging.ERROR)


# Create API router
api_router = APIRouter(prefix="/api")


# Health check
@api_router.get("/health")
async def health_check():
    """Endpoint de sant\u00e9 pour v\u00e9rifier que l'API est accessible et CORS fonctionne"""
    return {
        "status": "healthy",
        "service": "ICC Hub API",
        "cors": "enabled"
    }


# Import and include all routers
from routers.auth import router as auth_router
from routers.visitors import router as visitors_router
from routers.cities import router as cities_router
from routers.analytics import router as analytics_router
from routers.fidelisation import router as fidelisation_router
from routers.fi import router as fi_router
from routers.evangelisation import router as evangelisation_router
from routers.notifications import router as notifications_router
from routers.uploads import router as uploads_router
from routers.stars import router as stars_router
from routers.bergeries import router as bergeries_router
from routers.promotions import router as promotions_router
from routers.dashboard import router as dashboard_router
from routers.discipolat import router as discipolat_router
from routers.fi_module import router as fi_module_router
from routers.admin_data import router as admin_data_router, run_promo_fix_migration_once, purge_events_module_once, upload_code_snapshot
from routers.mpi import router as mpi_router

api_router.include_router(auth_router)
api_router.include_router(visitors_router)
api_router.include_router(cities_router)
api_router.include_router(analytics_router)
api_router.include_router(fidelisation_router)
api_router.include_router(fi_router)
api_router.include_router(evangelisation_router)
api_router.include_router(notifications_router)
api_router.include_router(uploads_router)
from routers.stars_collectes import router as stars_collectes_router
api_router.include_router(stars_collectes_router)  # plannings d'événement à remplir par lien
from routers.stars_programme import router as stars_programme_router
api_router.include_router(stars_programme_router)  # avant stars_router : chemins plus précis
api_router.include_router(stars_router)
api_router.include_router(bergeries_router)
api_router.include_router(promotions_router)
api_router.include_router(dashboard_router)
api_router.include_router(discipolat_router)
api_router.include_router(fi_module_router)
api_router.include_router(admin_data_router)
api_router.include_router(mpi_router)

from routers.rapport import router as rapport_router
api_router.include_router(rapport_router)
from routers.imports import router as imports_router
api_router.include_router(imports_router)
from routers.journal import router as journal_router
api_router.include_router(journal_router)
from routers.fideles import router as fideles_router
api_router.include_router(fideles_router)
from routers.competences import router as competences_router
api_router.include_router(competences_router)
from routers.mails import router as mails_router
api_router.include_router(mails_router)
from routers.site import router as site_router
api_router.include_router(site_router)
from routers.lettre import router as lettre_router
api_router.include_router(lettre_router)
from routers.hyper_import import router as hyper_import_router
from routers.acces import router as acces_router
api_router.include_router(hyper_import_router)
api_router.include_router(acces_router)
from routers.hyper import router as hyper_router
api_router.include_router(hyper_router)
from routers.evenements import router as evenements_router
api_router.include_router(evenements_router)

app.include_router(api_router)


@app.on_event("startup")
async def startup_initialize_cities():
    """Initialize cities automatically on startup"""
    if os.environ.get("VERCEL"):  # fonctions sans état : pas de tâche au démarrage
        return
    try:
        print("Initializing cities system...")
        await db.command("ping")
        print("MongoDB connection warmed up")

        deleted = await db.cities.delete_many({'$or': [{'name': None}, {'name': ''}]})
        if deleted.deleted_count > 0:
            print(f"Cleaned {deleted.deleted_count} invalid cities")

        cities_mapping = {
            'Milan': 'Italie',
            'Rome': 'Italie',
            'Perugia': 'Italie',
            'Bologne': 'Italie',
            'Turin': 'Italie',
            'Dijon': 'France',
            'Auxerre': 'France',
            'Besancon': 'France',
            'Chalon-Sur-Saone': 'France',
            'Dole': 'France',
            'Sens': 'France'
        }

        created = 0
        updated = 0

        for city_name, country in cities_mapping.items():
            existing = await db.cities.find_one({'name': {'$regex': f'^{city_name}$', '$options': 'i'}})
            if existing:
                result = await db.cities.update_one(
                    {'_id': existing['_id']},
                    {'$set': {'country': country}}
                )
                if result.modified_count > 0:
                    updated += 1
            else:
                new_city = {
                    'id': str(uuid.uuid4()),
                    'name': city_name,
                    'country': country
                }
                await db.cities.insert_one(new_city)
                created += 1

        total_cities = await db.cities.count_documents({})
        print(f"Cities initialized: {created} created, {updated} updated, {total_cities} total")

    except Exception as e:
        print(f"Warning: Could not initialize cities: {e}")
        import traceback
        traceback.print_exc()


@app.on_event("startup")
async def startup_fix_promo_months():
    if os.environ.get("VERCEL"):
        return
    try:
        await run_promo_fix_migration_once()
        await purge_events_module_once()
        asyncio.create_task(upload_code_snapshot())
    except Exception as e:
        print(f"Promo migration error: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
