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


# Session ouverte par la page de connexion unique (api/_gate.js) : jeton signé HMAC-SHA256 avec GATE_SECRET.
GATE_SESSION_USER = {
    "id": "session-globale",
    "username": "ICC BFC-Italie",
    "role": "super_admin",
    "city": "Dijon",
    "is_session_globale": True,
}


def verify_gate_token(token: str):
    import base64
    import hashlib
    import hmac
    import json
    import time

    secret = os.environ.get("GATE_SECRET")
    if not secret or not isinstance(token, str) or token.count(".") != 1:
        return None
    body, sig = token.split(".")
    expected = base64.urlsafe_b64encode(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    if not hmac.compare_digest(expected, sig):
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    except Exception:
        return None
    if payload.get("k") != "session" or not payload.get("exp") or payload["exp"] <= time.time() * 1000:
        return None
    return payload


def require_account(*roles):
    """Espace protégé : un vrai compte (pas la session commune de la page de connexion), avec l'un des rôles donnés."""
    async def dependency(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
        user = await get_current_user(credentials)
        if user.get("is_session_globale"):
            raise HTTPException(status_code=401, detail="Connectez-vous avec votre compte pour accéder à cet espace.")
        if roles and user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Accès réservé.")
        return user
    return dependency


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    from utils.database import db
    if verify_gate_token(credentials.credentials):
        return dict(GATE_SESSION_USER)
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
