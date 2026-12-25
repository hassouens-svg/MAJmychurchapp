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
# Accès complet = « Administrateur » : voit toutes les villes et gère tout (mêmes droits que le super administrateur).
GATE_SESSION_USER = {
    "id": "session-globale",
    "username": "Administrateur",
    "role": "super_admin",
    "city": "Dijon",
    "is_session_globale": True,
    "acces": "complet",
}


def gate_session_user(payload: dict) -> dict:
    """Utilisateur correspondant à un jeton de la porte d'entrée : accès complet, ou accès limité à une ville."""
    if payload.get("s") == "ville":
        ville = payload.get("v")
        if not ville:
            raise HTTPException(status_code=401, detail="Choisissez votre ville pour continuer.")
        # Même logique que le rôle « Berger d'Église » : les modules n'affichent que cette ville
        return {"id": f"session-ville-{ville}", "username": f"ICC {ville}", "role": "responsable_eglise",
                "city": ville, "is_session_globale": True, "acces": "ville"}
    user = dict(GATE_SESSION_USER)
    if payload.get("h"):
        user["h"] = 1  # Espace Gestion de l'Hyper Admin
        user["username"] = "Hyper Admin"
    return user


def _b64(data: bytes) -> str:
    import base64
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def _hmac(secret: str, texte: str) -> str:
    import hashlib
    import hmac
    return _b64(hmac.new(secret.encode(), texte.encode(), hashlib.sha256).digest())


def sign_gate(payload: dict) -> str:
    """Jeton au même format que api/_gate.js (corps JSON base64url + signature HMAC-SHA256 avec GATE_SECRET)."""
    import json
    body = _b64(json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode())
    return f"{body}.{_hmac(os.environ['GATE_SECRET'], body)}"


def read_gate(token: str, kind: str = "session"):
    """Vérifie un jeton signé par la porte (signature, type et expiration). Renvoie son contenu ou None."""
    import base64
    import hmac
    import json
    import time

    secret = os.environ.get("GATE_SECRET")
    if not secret or not isinstance(token, str) or token.count(".") != 1:
        return None
    body, sig = token.split(".")
    if not hmac.compare_digest(_hmac(secret, body), sig):
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    except Exception:
        return None
    if payload.get("k") != kind or not payload.get("exp") or payload["exp"] <= time.time() * 1000:
        return None
    return payload


def identifiant_signe(identifiant: str) -> str:
    """Empreinte de l'identifiant saisi, inscrite dans le ticket de la porte (le ticket ne vaut que pour cet identifiant)."""
    return _hmac(os.environ.get("GATE_SECRET", ""), "e:" + identifiant.strip().lower())


def verify_gate_token(token: str):
    return read_gate(token, "session")


def session_autorisee(user: dict, roles) -> bool:
    """
    Droits des accès de la porte d'entrée sur les espaces protégés :
    - accès complet (« Administrateur ») : tout, administration comprise ;
    - accès ville : les modules seulement, limités à sa ville ; le tableau de bord et l'espace des Bergers d'Église
      demandent un compte (créé par le superadmin).
    """
    if user.get("acces") == "ville":
        return False
    return True  # accès complet : Administrateur


def require_account(*roles):
    """
    Espace protégé. Sans rôle : administration, réservée au compte superadmin (ou aux comptes créés par lui).
    Avec rôles : un compte ayant l'un de ces rôles, ou un accès de la porte d'entrée autorisé (voir session_autorisee).
    """
    async def dependency(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
        user = await get_current_user(credentials)
        if user.get("is_session_globale"):
            if not session_autorisee(user, roles):
                raise HTTPException(status_code=401, detail="Connectez-vous avec un compte autorisé pour accéder à cet espace.")
            return user
        if roles and user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Accès réservé.")
        return user
    return dependency


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    from utils.database import db
    gate = verify_gate_token(credentials.credentials)
    if gate and gate.get("s") == "compte":
        # Compte personnel (créé par le superadmin) ouvert directement depuis la page d'accès
        user = await db.users.find_one({"id": gate.get("u")}, {"_id": 0, "password": 0})
        if not user or user.get("is_blocked"):
            raise HTTPException(status_code=401, detail="Compte introuvable ou bloqué. Reconnectez-vous.")
        from utils.niveaux import MESSAGE_ANCIEN, ROLE_INTERNE, compte_actif
        if not compte_actif(user):
            raise HTTPException(status_code=401, detail=MESSAGE_ANCIEN)
        if user.get("niveau"):
            user["role"] = ROLE_INTERNE  # Key User et STARS : pages limitées à la ville du compte
        user["acces"] = "compte"
        return user
    if gate:
        return gate_session_user(gate)
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        from utils.niveaux import MESSAGE_ANCIEN, ROLES_ADMIN
        if user.get("is_blocked") or user.get("niveau") or user.get("role") not in ROLES_ADMIN:
            raise HTTPException(status_code=401, detail=MESSAGE_ANCIEN)

        # Override role and city from JWT token if present (for department-based login)
        if "role" in payload:
            user["role"] = payload["role"]
        if "city" in payload:
            user["city"] = payload["city"]

        return user
    except InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
