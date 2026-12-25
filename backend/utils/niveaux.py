"""
Niveaux d'accès de l'application.

  Niveau 1 · Hyper Admin : identifiants de la plateforme (HYPER_EMAIL / HYPER_PASSWORD_HASH). Depuis la page de
             connexion, il choisit l'Espace Technique (pilotage de toutes les églises) ou l'Espace Gestion
             (toutes les villes, tous les tableaux de bord, comme l'ancien accès Administrateur).
  Niveau 2 · Key User : un compte par personne, rattaché à UNE ville. Il voit et gère tout, mais seulement pour
             sa ville. Il crée d'autres Key Users de sa ville et des accès STARS.
  Niveau 3 · STARS : un compte par personne, rattaché à une ville et à un ou plusieurs modules (ou à tous).
             Il ne voit que ses modules ; « Événements » est ouvert à tout le monde.

Les comptes Key User et STARS portent le champ « niveau ». Ils gardent le rôle interne « responsable_eglise »,
qui limite déjà toutes les pages à la ville du compte ; les modules des STARS sont contrôlés ici, sur chaque requête.
Les anciens comptes personnels (pilotes, bergers, accueil…) n'ont pas de niveau : leur connexion est refusée,
mais leurs fiches restent intactes (elles servent encore de données : pilotes des FI, bergers des promotions…).
Les comptes Administrateur d'une église (rôle super_admin ou pasteur) restent ouverts.
"""
import re
from typing import Optional
from fastapi import HTTPException

KEY_USER = "key_user"
STARS = "stars"
NIVEAUX = (KEY_USER, STARS)
ROLE_INTERNE = "responsable_eglise"
ROLES_ADMIN = ("super_admin", "pasteur")

# Modules attribuables à un accès STARS (ordre d'affichage). « evenements » est ouvert à tous.
MODULES_STARS = ["accueil", "promotions", "familles-impact", "mpi", "evangelisation", "ministere-stars"]
TOUT = "tout"

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def email_valide(e: str) -> bool:
    return bool(_EMAIL.match((e or "").strip()))


def modules_propres(modules) -> list:
    """Liste de modules nettoyée ; [TOUT] si tous les modules sont demandés."""
    m = [x for x in (modules or []) if x in MODULES_STARS or x == TOUT]
    if TOUT in m or set(MODULES_STARS) <= set(m):
        return [TOUT]
    return [x for x in MODULES_STARS if x in m]


def compte_actif(user: dict) -> bool:
    """Un compte personnel peut-il encore se connecter ?"""
    if not user or user.get("is_blocked"):
        return False
    return user.get("niveau") in NIVEAUX or user.get("role") in ROLES_ADMIN


MESSAGE_ANCIEN = ("Cet ancien compte n'est plus utilisé. Demandez un accès Key User ou STARS "
                  "au responsable de votre ville.")


# ---------------------------------------------------------------- contrôle des requêtes des STARS

# Toujours ouverts (accueil de l'application, menus, profil)
_COMMUNS = ("auth", "eglise", "acces", "notifications", "usage", "evenements", "uploads", "site", "public")
# Pilotage : réservés aux Key Users et au-dessus
_PILOTAGE = ("admin", "analytics", "dashboard", "journaux", "utilisation", "imports", "rapport", "debug",
             "bergers-eglise", "fideles", "mails", "competences", "hyper")


def refus_stars(user: dict, methode: str, chemin: str) -> Optional[str]:
    """Message de refus si cet accès STARS ne peut pas faire cette requête, sinon None."""
    from utils.eglises import MODULES, module_de_chemin
    parts = [p for p in chemin.split("/") if p]
    tete = parts[1] if len(parts) > 1 else ""
    modules = user.get("modules") or []
    if tete == "acces":
        return None if (len(parts) > 2 and parts[2] == "moi") else "La gestion des accès est réservée aux Key Users."
    if tete in _COMMUNS:
        return None
    if tete in _PILOTAGE:
        return "Cette page est réservée aux Key Users."
    if tete in ("users", "cities"):
        return None if methode == "GET" else "La gestion des comptes et des villes est réservée aux Key Users."
    module = module_de_chemin(chemin)
    if module and module != "evenements" and TOUT not in modules and module not in modules:
        return f"Votre accès ne comprend pas le module « {MODULES[module][0]} »."
    return None


async def controler_requete(request, payload: Optional[dict]) -> Optional[tuple]:
    """
    Contrôle commun à toutes les requêtes de l'API (appelé dans l'espace de l'église de la requête).
    Renvoie (statut, message) pour refuser, sinon None.
    """
    if not payload:
        return None
    s = payload.get("s") or "complet"
    if s == "compte":
        from utils.database import db
        user = await db.users.find_one({"id": payload.get("u")}, {"_id": 0, "password": 0})
        if not user or user.get("is_blocked"):
            return 401, "Compte introuvable ou bloqué. Reconnectez-vous."
        if not compte_actif(user):
            return 401, MESSAGE_ANCIEN
        if user.get("niveau") == STARS:
            refus = refus_stars(user, request.method, request.url.path)
            if refus:
                return 403, refus
        return None
    # Accès partagés (Administrateur commun, accès ville commun) : l'Hyper Admin peut les couper
    if not payload.get("h") and s in ("complet", "ville"):
        reglages = await acces_partages()
        if not reglages.get(s, True):
            return 401, "Cet accès commun a été désactivé. Connectez-vous avec votre compte personnel."
    return None


async def acces_partages() -> dict:
    """Interrupteurs des accès communs de la page de connexion (registre de la plateforme)."""
    from utils.database import db
    from utils.eglises import registre
    async with registre():
        d = await db.parametres.find_one({"id": "acces_partages"}, {"_id": 0})
    return {"complet": (d or {}).get("complet", True), "ville": (d or {}).get("ville", True)}


def exiger(condition: bool, message: str, statut: int = 403):
    if not condition:
        raise HTTPException(status_code=statut, detail=message)
