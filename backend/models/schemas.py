from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any, Union
from datetime import datetime, timezone, timedelta
import uuid

# ==================== MODELS ====================

class City(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    country: Optional[str] = "France"

class CityCreate(BaseModel):
    name: str
    country: Optional[str] = "France"

class ReferentPermissions(BaseModel):
    can_view_all_months: bool = False
    can_edit_visitors: bool = True
    can_stop_tracking: bool = True
    can_add_comments: bool = True
    can_mark_presence: bool = True
    can_view_analytics: bool = False

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password: str  # hashed
    plain_password: Optional[str] = None  # Mot de passe en clair pour export (super_admin only)
    city: str
    role: str  # superviseur_promos, superviseur_fi, referent, accueil, promotions, pilote_fi, responsable_secteur, pasteur, super_admin, responsable_eglise, gestion_projet, respo_departement, star
    telephone: Optional[str] = None  # Phone number (especially for pilote_fi)
    assigned_month: Optional[Union[str, List[str]]] = None  # For referents: "2025-01"
    promo_name: Optional[str] = None  # Custom name for promo (instead of "2025-01")
    assigned_secteur_id: Optional[str] = None  # For responsable_secteur
    assigned_fi_id: Optional[str] = None  # DEPRECATED: Use assigned_fi_ids instead
    assigned_fi_ids: Optional[List[str]] = []  # For pilote_fi - multiple FIs
    permissions: Optional[Dict[str, bool]] = None  # For referents permissions
    dashboard_permissions: Optional[Dict[str, bool]] = None  # What user can see in their dashboard (controlled by super_admin)
    is_blocked: bool = False  # For blocking users
    team_members: Optional[List[Dict[str, str]]] = []  # For responsable_promo - list of team members with firstname/lastname
    assigned_departement: Optional[str] = None  # For respo_departement: department name
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    username: str
    password: str
    city: str
    role: str
    telephone: Optional[str] = None
    assigned_month: Optional[Union[str, List[str]]] = None
    permissions: Optional[Dict[str, bool]] = None
    assigned_departement: Optional[str] = None  # For respo_departement

class UserUpdate(BaseModel):
    username: Optional[str] = None
    city: Optional[str] = None
    role: Optional[str] = None
    assigned_month: Optional[Union[str, List[str]]] = None
    promo_name: Optional[str] = None  # Custom name for promo
    assigned_fi_id: Optional[str] = None  # DEPRECATED
    assigned_fi_ids: Optional[List[str]] = None  # Multiple FIs for pilote_fi
    assigned_secteur_id: Optional[str] = None
    permissions: Optional[Dict[str, bool]] = None
    team_members: Optional[List[Dict[str, str]]] = None  # For responsable_promo team
    dashboard_permissions: Optional[Dict[str, bool]] = None
    assigned_departement: Optional[str] = None  # For respo_departement

class UserLogin(BaseModel):
    username: str
    password: str
    city: Optional[str] = None  # Optionnel pour pasteur/superadmin
    department: Optional[str] = None  # "accueil" or "promotion"

class CulteStats(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    date: str  # Date du dimanche YYYY-MM-DD
    ville: str
    type_culte: str  # "Culte 1", "Culte 2", "EJP", "Événements spéciaux"
    nombre_fideles: int
    nombre_adultes: int = 0  # Nombre d'adultes
    nombre_enfants: int = 0  # Nombre d'enfants
    nombre_stars: int
    commentaire: Optional[str] = None  # Commentaire pour chaque type de culte
    created_by: str  # Username de celui qui a créé
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = None

class CulteStatsCreate(BaseModel):
    date: str
    ville: str
    type_culte: str
    nombre_fideles: int
    nombre_adultes: int = 0
    nombre_enfants: int = 0
    nombre_stars: int
    commentaire: Optional[str] = None

class CulteStatsUpdate(BaseModel):
    nombre_fideles: Optional[int] = None
    nombre_adultes: Optional[int] = None
    nombre_enfants: Optional[int] = None
    nombre_stars: Optional[int] = None
    commentaire: Optional[str] = None

class PresenceEntry(BaseModel):
    date: str
    present: Optional[bool] = None  # Optionnel: peut être null si seulement commentaire
    commentaire: Optional[str] = None

class CommentEntry(BaseModel):
    date: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    author: str
    text: str

class Visitor(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    firstname: str
    lastname: Optional[str] = None
    city: Optional[str] = None
    types: Optional[List[str]] = []
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    photo_url: Optional[str] = None
    arrival_channel: Optional[str] = None
    age_range: Optional[str] = None
    visit_date: Optional[str] = None
    assigned_month: str = ""
    presences_dimanche: List[PresenceEntry] = Field(default_factory=list)
    presences_jeudi: List[PresenceEntry] = Field(default_factory=list)
    formation_pcnc: bool = False
    formation_au_coeur_bible: bool = False
    formation_star: bool = False
    comments: List[CommentEntry] = Field(default_factory=list)
    tracking_stopped: bool = False
    stop_reason: Optional[str] = None
    stopped_by: Optional[str] = None
    stopped_date: Optional[str] = None
    is_ancien: bool = False
    ejp: bool = False
    culte_type: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class VisitorCreate(BaseModel):
    firstname: str
    lastname: Optional[str] = None
    city: Optional[str] = None
    types: Optional[List[str]] = []
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    arrival_channel: Optional[str] = None
    age_range: Optional[str] = None
    visit_date: Optional[str] = None
    is_ancien: bool = False
    ejp: bool = False
    culte_type: Optional[str] = None

class VisitorUpdate(BaseModel):
    firstname: Optional[str] = None
    lastname: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    email: Optional[EmailStr] = None
    arrival_channel: Optional[str] = None
    age_range: Optional[str] = None
    types: Optional[List[str]] = None
    type: Optional[str] = None
    city: Optional[str] = None
    formation_pcnc: Optional[bool] = None
    formation_au_coeur_bible: Optional[bool] = None
    formation_star: Optional[bool] = None
    ejp: Optional[bool] = None
    visit_date: Optional[str] = None
    culte_type: Optional[str] = None
    est_disciple: Optional[str] = None  # "Oui", "En Cours", "Non"
    date_devenu_disciple: Optional[str] = None

class CommentAdd(BaseModel):
    text: str

class PresenceAdd(BaseModel):
    date: str
    present: Optional[bool] = None  # Optionnel: peut être null si seulement commentaire
    type: str  # "dimanche" or "jeudi"
    commentaire: Optional[str] = None

class FormationUpdate(BaseModel):
    formation_type: str  # "pcnc", "au_coeur_bible", "star"
    completed: bool

class StopTracking(BaseModel):
    reason: str


# ==================== FAMILLES D'IMPACT MODELS ====================

class Secteur(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nom: str
    ville: str
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SecteurCreate(BaseModel):
    nom: str
    ville: str

class FamilleImpact(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nom: str
    secteur_id: str
    ville: str
    adresse: Optional[str] = None
    pilote_id: Optional[str] = None  # DEPRECATED: Use pilote_ids
    pilote_ids: Optional[List[str]] = []  # Multiple pilotes per FI
    heure_debut: Optional[str] = None  # Heure de début de la FI (format HH:MM)
    heure_fin: Optional[str] = None  # Heure de fin de la FI (format HH:MM)
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FamilleImpactCreate(BaseModel):
    nom: str
    secteur_id: str
    ville: str
    adresse: Optional[str] = None
    pilote_id: Optional[str] = None  # DEPRECATED
    pilote_ids: Optional[List[str]] = []  # Multiple pilotes
    heure_debut: Optional[str] = None  # Heure de début (HH:MM)
    heure_fin: Optional[str] = None  # Heure de fin (HH:MM)

class MembreFI(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    prenom: str
    nom: str
    fi_id: str
    date_ajout: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    source: str  # "manuel" or "nouveau_arrivant"
    nouveau_arrivant_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MembreFICreate(BaseModel):
    prenom: str
    nom: str
    fi_id: str
    source: str = "manuel"
    nouveau_arrivant_id: Optional[str] = None

class PresenceFI(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    membre_fi_id: str
    date: str  # Format: "2025-01-09" (jeudi)
    present: bool
    commentaire: Optional[str] = None
    marked_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PresenceFICreate(BaseModel):
    membre_fi_id: str
    date: str
    present: bool
    commentaire: Optional[str] = None

class AffectationFI(BaseModel):
    nouveau_arrivant_id: str
    fi_id: str


class Notification(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str  # Utilisateur qui reçoit la notification
    type: str  # 'presence_reminder', 'fi_stagnation', 'low_fidelisation', 'unassigned_visitor'
    message: str
    data: Optional[Dict[str, Any]] = None  # Données supplémentaires (IDs, etc.)
    read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class NotificationCreate(BaseModel):
    user_id: str
    type: str
    message: str
    data: Optional[Dict[str, Any]] = None

# ==================== EVENTS & PROJECTS MODELS ====================

class Projet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    titre: str
    description: Optional[str] = None
    statut: str = "planifie"  # planifie, en_cours, termine, annule
    date_debut: Optional[str] = None  # Format: "2025-01-15"
    date_fin: Optional[str] = None
    budget_prevu: Optional[float] = 0.0
    budget_reel: Optional[float] = 0.0
    ville: str
    created_by: str  # username
    team_members: Optional[List[Dict[str, str]]] = []  # [{"nom": "Jean Dupont", "email": "jean@email.com"}]
    archived: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ProjetCreate(BaseModel):
    titre: str
    description: Optional[str] = None
    statut: str = "planifie"
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    budget_prevu: Optional[float] = 0.0
    ville: str
    team_members: Optional[List[Dict[str, str]]] = []

class ProjetUpdate(BaseModel):
    titre: Optional[str] = None
    description: Optional[str] = None
    statut: Optional[str] = None
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    budget_prevu: Optional[float] = None
    budget_reel: Optional[float] = None
    team_members: Optional[List[Dict[str, str]]] = None

class Pole(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    projet_id: str
    nom: str
    description: Optional[str] = None
    responsable: Optional[str] = None  # username
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PoleCreate(BaseModel):
    projet_id: str
    nom: str
    description: Optional[str] = None
    responsable: Optional[str] = None

class PoleUpdate(BaseModel):
    nom: Optional[str] = None
    description: Optional[str] = None
    responsable: Optional[str] = None

class Tache(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    projet_id: str
    pole_id: Optional[str] = None
    titre: str
    description: Optional[str] = None
    assigne_a: Optional[str] = None  # username
    statut: str = "a_faire"  # a_faire, en_cours, termine, en_retard
    deadline: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TacheCreate(BaseModel):
    projet_id: str
    pole_id: Optional[str] = None
    titre: str
    description: Optional[str] = None
    assigne_a: Optional[str] = None
    statut: Optional[str] = "a_faire"  # Default to "a_faire" but allow override
    deadline: Optional[str] = None

class TacheUpdate(BaseModel):
    titre: Optional[str] = None
    description: Optional[str] = None
    assigne_a: Optional[str] = None
    statut: Optional[str] = None
    deadline: Optional[str] = None
    pole_id: Optional[str] = None

class Depense(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    projet_id: str
    montant: float
    raison: str
    date: str  # Date de la dépense
    created_by: str  # username
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DepenseCreate(BaseModel):
    projet_id: str
    montant: float
    raison: str
    date: Optional[str] = None


class Jalon(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    projet_id: str
    titre: str
    description: Optional[str] = None
    acteur: Optional[str] = None  # username
    date_debut: Optional[str] = None  # datetime ISO format (YYYY-MM-DDTHH:mm)
    date_fin: Optional[str] = None  # datetime ISO format (YYYY-MM-DDTHH:mm)
    statut: str = "a_faire"  # a_faire, en_cours, termine, en_retard, annule
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class JalonCreate(BaseModel):
    projet_id: str
    titre: str
    description: Optional[str] = None
    acteur: Optional[str] = None
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None

class JalonUpdate(BaseModel):
    titre: Optional[str] = None
    description: Optional[str] = None
    acteur: Optional[str] = None
    date_debut: Optional[str] = None
    date_fin: Optional[str] = None
    statut: Optional[str] = None

class CommentaireProjet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    projet_id: str
    user: str  # username
    texte: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CommentaireProjetCreate(BaseModel):
    projet_id: str
    texte: str

class FichierProjet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    projet_id: str
    nom: str
    url: str
    type: str  # "document", "image", "autre"
    uploaded_by: str  # username
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PasswordReset(BaseModel):
    new_password: str



# ==================== MY EVENT CHURCH MODELS ====================
class EventRSVPCreate(BaseModel):
    name: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    is_star: bool = False
    email: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None  # Ville (église) choisie
    status: str = "confirmed"
    guests_count: int = 1
    message: Optional[str] = None
    payment_method: Optional[str] = None  # "card" ou "cash"
    source: Optional[str] = None


# ============== COMPTES RENDUS BERGERIE MODELS ==============

class CompteRenduBergerie(BaseModel):
    """Modèle pour les comptes rendus hebdomadaires des bergeries"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    date_compte_rendu: str  # Date du CR (format: "2025-02-11")
    semaine: int  # Numéro de semaine (1-52)
    annee: int  # Année
    ville: str
    type_bergerie: str  # "bergerie_promo" ou "ex_groupe_disciples"
    bergerie_id: str  # ID de la bergerie
    bergerie_nom: str  # Nom de la bergerie pour référence
    nombre_personnes_bergerie: int  # Nombre de personnes dans la bergerie au moment du CR
    statut_presence: Optional[str] = "present"  # "present" ou "absent"
    
    # Stats
    nbre_pers_culte: Optional[int] = 0
    nbre_sorties_evangelisation: Optional[int] = 0
    stats_priere_matin: Optional[int] = 0
    stats_priere_midi: Optional[int] = 0
    stats_priere_soir: Optional[int] = 0
    participation_reunion_bergerie: Optional[int] = 0
    commentaire: Optional[str] = ""
    
    # Metadata
    created_by: str  # Username de celui qui a créé
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CompteRenduBergerieCreate(BaseModel):
    """Modèle pour créer un compte rendu"""
    date_compte_rendu: str
    semaine: int
    annee: int
    ville: str
    type_bergerie: str
    bergerie_id: str
    bergerie_nom: str
    nombre_personnes_bergerie: int
    statut_presence: Optional[str] = "present"  # "present" ou "absent"
    nbre_pers_culte: Optional[int] = 0
    nbre_sorties_evangelisation: Optional[int] = 0
    stats_priere_matin: Optional[int] = 0
    stats_priere_midi: Optional[int] = 0
    stats_priere_soir: Optional[int] = 0
    participation_reunion_bergerie: Optional[int] = 0
    commentaire: Optional[str] = ""


# ============== NOTIFICATIONS MODELS ==============

class FCMToken(BaseModel):
    """Modèle pour stocker les tokens FCM des utilisateurs"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    token: str
    device_type: Optional[str] = None  # "android", "ios", "web"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_used: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class NotificationCreateV2(BaseModel):  # noqa: F811
    title: str
    message: str
    department: Optional[str] = None  # Département cible
    city: Optional[str] = None  # Ville cible
    event_id: Optional[str] = None  # Événement associé (optionnel)
    target_users: Optional[List[str]] = None  # IDs utilisateurs spécifiques
    target_roles: Optional[List[str]] = None  # Rôles ciblés
    send_to_all: bool = False  # Envoyer à tous
    scheduled_at: Optional[str] = None  # Date/heure programmée (ISO format)
    
class NotificationV2(BaseModel):  # noqa: F811
    """Modèle de notification stockée"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    message: str
    department: Optional[str] = None
    city: Optional[str] = None
    event_id: Optional[str] = None
    target_users: Optional[List[str]] = None
    target_roles: Optional[List[str]] = None
    send_to_all: bool = False
    scheduled_at: Optional[str] = None
    sent_at: Optional[str] = None
    status: str = "pending"  # pending, sent, failed, scheduled
    sent_count: int = 0
    failed_count: int = 0
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class KPIDiscipolatEntry(BaseModel):
    visitor_id: Optional[str] = None
    mois: str  # Format: "2024-01"
    presence_dimanche: int = 0
    presence_fi: int = 0
    presence_reunion_disciples: int = 0
    service_eglise: int = 0
    consommation_pain_jour: int = 0
    bapteme: int = 0
    commentaire: str = ""


class ManualStatusUpdate(BaseModel):
    manual_status: Optional[str] = None
    manual_commentaire: str = ""


class ContactGroup(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    contacts: List[Dict[str, str]]
    created_by: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class BergerPresence(BaseModel):
    berger_id: str
    date: str
    present: bool
    priere: bool = False
    commentaire: Optional[str] = None
    enregistre_par: str
    ville: str
    promo_name: Optional[str] = None
    noms_bergers: Optional[str] = None
    personnes_suivies: Optional[int] = None

class BergerPresenceBatch(BaseModel):
    presences: list[BergerPresence]


class WhatsAppCampaign(BaseModel):
    titre: str
    message: str
    destinataires: List[Dict[str, str]]
    template_id: Optional[str] = None


class PlanningActivite(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nom: str
    annee: int  # Année du planning (2025-2035)
    semestre: int  # 1 ou 2
    date_debut: str  # Date de début
    date_fin: str  # Date de fin
    date: Optional[str] = None  # DEPRECATED - Pour compatibilité
    ministeres: str  # Texte libre au lieu de List[str]
    statut: str  # "À venir", "Reporté", "Annulé", "Fait"
    commentaire: str = ""
    ville: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ==================== MINISTERE STARS MODELS ====================

class StarCreate(BaseModel):
    prenom: str
    nom: str
    jour_naissance: int  # 1-31
    mois_naissance: int  # 1-12
    departements: List[str]  # Liste des départements (peut être multiple)
    ville: Optional[str] = None

class Star(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    prenom: str
    nom: str
    jour_naissance: int
    mois_naissance: int
    departements: List[str]
    ville: str
    statut: str = "actif"  # actif ou non_actif
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class StarUpdate(BaseModel):
    prenom: Optional[str] = None
    nom: Optional[str] = None
    jour_naissance: Optional[int] = None
    mois_naissance: Optional[int] = None
    departements: Optional[List[str]] = None
    statut: Optional[str] = None


# ==================== EVANGELISATION MODELS (NOUVEAU SYSTÈME) ====================

class PersonneEvangelisee(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    nom: str
    prenom: str
    contact: str = ""
    priere_salut: bool = False

class EvangelisationSubmission(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    ville: str
    type_evangelisation: str  # "eglise", "bergerie", "famille_impact"
    
    # Pour bergerie
    type_bergerie: Optional[str] = None  # "promotion" ou "groupe_disciple"
    bergerie_id: Optional[str] = None
    bergerie_nom: Optional[str] = None
    
    # Pour famille d'impact
    famille_impact_id: Optional[str] = None
    famille_impact_nom: Optional[str] = None
    
    # Données de l'évangélisation
    date_evangelisation: str
    nombre_gagneurs_ames: int = 0
    nombre_personnes_evangelisees: int = 0
    nombre_nouvelles_naissances: int = 0
    
    # Liste des personnes
    personnes: List[PersonneEvangelisee] = []
    
    # Métadonnées
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    source: str = "formulaire"  # "formulaire" ou "lien_public"


class RemonteeStarsCreate(BaseModel):
    nom: str = ""
    prenom: str = ""
    is_anonyme: bool = False
    departement: str = ""
    ville: str
    message: str


class PlanningEntry(BaseModel):
    type_culte: Optional[str] = None  # "Culte 1", "Culte 2", "EJP", "Tous les cultes", "Événements spéciaux"
    role: Optional[str] = None  # Rôle/Service dans le planning
    poles: Optional[List[str]] = []  # Liste de pôles (0 à plusieurs)
    membre_ids: Optional[List[str]] = []  # IDs des membres assignés (sélection multiple)
    membres_noms: Optional[List[str]] = []  # Noms des membres assignés
    # Legacy fields pour rétro-compatibilité
    pole1: Optional[str] = None
    pole2: Optional[str] = None
    membre_id: Optional[str] = None
    membre_nom: Optional[str] = None
    commentaire: Optional[str] = None

class PlanningCreate(BaseModel):
    departement: str
    semaine: int  # 1-52
    annee: int
    entries: List[PlanningEntry]


class ChatMessage(BaseModel):
    message: str
    session_id: Optional[str] = None
    role: Optional[str] = None  # Rôle de l'utilisateur dans l'application

class ChatResponse(BaseModel):
    response: str
    session_id: str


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


class BergerieDisciple(BaseModel):  # noqa: F811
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

