import os
from dotenv import load_dotenv
from pathlib import Path

from utils.docstore import make_store

ROOT_DIR = Path(__file__).parent.parent
load_dotenv(ROOT_DIR / '.env')

# Base de données : Supabase (SUPABASE_URL + SUPABASE_SECRET_KEY), sinon MongoDB (MONGO_URL) pour l'ancien
# environnement ou la démonstration locale.
db, client = make_store()
if db is None:
    from motor.motor_asyncio import AsyncIOMotorClient

    client = AsyncIOMotorClient(os.environ['MONGO_URL'])
    db = client[os.environ['DB_NAME']]
