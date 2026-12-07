from fastapi import HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from passlib.context import CryptContext
import jwt
from jwt.exceptions import InvalidTokenError
import os
from datetime import datetime, timezone, timedelta

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
SECRET_KEY = os.environ["SECRET_KEY"]
ALGORITHM = "HS256"

# Security
security = HTTPBearer()


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


ACCESS_TOKEN_EXPIRE_DAYS = int(os.environ.get("ACCESS_TOKEN_EXPIRE_DAYS", "30"))


def create_access_token(data: dict) -> str:
    """Crée un JWT. Les jetons expirent désormais (30 jours par défaut) au lieu d'être valables à vie."""
    payload = dict(data)
    payload.setdefault("exp", datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS))
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def is_super_admin(user: dict) -> bool:
    """Check if user is Super Admin or Pasteur (same permissions)"""
    return user.get("role") in ["super_admin", "pasteur"]


def is_superviseur(user: dict) -> bool:
    """Check if user is Superviseur (Promos or FI)"""
    return user.get("role") in ["superviseur_promos", "superviseur_fi"]


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    from utils.database import db
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")

        # Override role and city from JWT token if present (for department-based login)
        if "role" in payload:
            user["role"] = payload["role"]
        if "city" in payload:
            user["city"] = payload["city"]

        return user
    except InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
