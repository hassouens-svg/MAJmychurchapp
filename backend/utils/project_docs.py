"""Functional documentation of every module (source for README + per-module docs)."""

PROJECT_INTRO = """# ICC BFC-ITALIE — Documentation complète du projet

Application de gestion d'église pour **Impact Centre Chrétien (ICC) Bourgogne-Franche-Comté et Italie**.
Elle couvre l'accueil et le suivi des nouveaux, les promotions (bergeries mensuelles), le discipolat,
les Familles d'Impact, l'évangélisation, le ministère de la prière (MPI), le ministère des Stars,
l'EJP, les statistiques de culte, les tableaux de bord pasteur / super admin et l'administration des données.

## Villes
- France : Dijon, Auxerre, Besançon, Chalon-Sur-Saone, Dole, Sens
- Italie : Milan, Rome, Perugia, Bologne, Turin

Chaque donnée est rattachée à une ville (`city` ou `ville`). Super Admin et Pasteur voient toutes les villes ;
les autres rôles ne voient que leur ville.

## Architecture technique
- **Frontend** : React 19 (CRA + craco), React Router, Tailwind CSS, composants Shadcn/UI (`src/components/ui`),
  icônes lucide-react, notifications `sonner`, PDF côté client avec `jspdf` + `jspdf-autotable`
  (toujours `autoTable(doc, {...})`, jamais `doc.autoTable`), graphiques recharts.
- **Backend** : FastAPI (Python), routes toutes préfixées par `/api`, découpées en routeurs dans `backend/routers/`.
- **Base de données** : MongoDB (driver async motor), une collection par type de donnée, identifiants `id` (UUID texte).
- **Authentification** : JWT maison (`utils/auth.py`), mots de passe hashés bcrypt. Accès publics par code pour les
  bergeries et certains plannings.
- **Fichiers / images** : stockage objet Emergent (`utils/storage.py`), servis par `GET /api/uploads/{filename}`.
- **IA** : assistante « Audrey » (chatbot) via la clé universelle Emergent.
- **Notifications push** : Firebase Cloud Messaging (`public/firebase-messaging-sw.js`).
- **SMS** : Brevo (clé API à fournir).
- **Confidentialité** : site non indexé (`robots.txt`, balises `noindex`).

## Variables d'environnement
- frontend/.env : `REACT_APP_BACKEND_URL`
- backend/.env : `MONGO_URL`, `DB_NAME`, `CORS_ORIGINS`, `JWT_SECRET`, `EMERGENT_LLM_KEY`, `BREVO_API_KEY`, `FIREBASE_SERVER_KEY`

## Rôles
| Rôle | Périmètre |
|---|---|
| super_admin | Accès total, toutes villes, gestion des accès, données, exports |
| pasteur | Tableaux de bord et statistiques toutes villes |
| superviseur_promos | Supervise toutes les promotions d'une ville |
| responsable_promo / referent (berger) | Suit les nouveaux de sa promo (mois assigné `assigned_month`) |
| accueil | Saisie des nouveaux arrivants, lecture seule ensuite |
| promotions | Accès département promotions |
| superviseur_fi | Supervise les Familles d'Impact d'une ville |
| responsable_secteur | Gère un secteur de FI |
| pilote_fi | Pilote une Famille d'Impact (membres, présences) |
| respo_departement / star | Ministère des Stars |
| gestion_projet | Ancien module événements (supprimé) |

## Règle métier centrale : les promotions
Une **promotion** (ou bergerie de promo) = toutes les personnes arrivées un **même mois**, quelle que soit l'année.
Le mois est stocké dans `visitors.assigned_month` au format `AAAA-MM` et est **toujours calculé à partir de la date de
visite** (`visit_date`). Exemple : une personne venue le 12 juillet est dans la promo **Juillet**, même si c'est le
berger de Septembre qui la saisit. Seuls les « anciens » ajoutés en masse par un berger prennent le mois du berger.
Les statistiques excluent toujours les personnes supprimées (`deleted: true`) et celles dont le suivi est arrêté
(`tracking_stopped: true`).
"""

MODULES = [
    {
        "slug": "accueil-nouveaux",
        "nom": "Accueil & suivi des nouveaux (visiteurs)",
        "routers": ["visitors.py", "fidelisation.py", "events.py"],
        "pages": ["RegisterPage", "VisitorsPage", "VisitorsTablePage", "VisitorDetailPage", "MarquerPresencesPage",
                  "StoppedVisitorsPage", "DeletedVisitorsPage", "ReferentsPage", "PCNCPage", "SuiviDisciplesPage", "ReproductionPage"],
        "collections": ["visitors", "visitor_kpis", "files"],
        "description": """Enregistrement et suivi de chaque personne qui vient à l'église.

**Données d'une personne** : prénom, nom, téléphone, email, adresse, photo, ville, types (Nouveau Arrivant, Nouveau Converti,
De passage), canal d'arrivée (évangélisation, invitation d'un membre, réseaux sociaux…), tranche d'âge, date de visite,
promo (`assigned_month`), type de culte, EJP, ancien ou non.

**Fonctionnement**
- Saisie par l'accueil, un berger, ou en public via `/register` et les pages publiques de bergerie.
- Le mois de promo est calculé depuis la date de visite (voir règle centrale).
- Présences du **dimanche** et du **jeudi** (listes `presences_dimanche`, `presences_jeudi`), marquage individuel ou en masse.
- Formations suivies : PCNC, Au Cœur de la Bible, STAR (booléens).
- Commentaires datés par les bergers.
- **Arrêt du suivi** (raison, auteur, date) → la personne sort des statistiques mais reste consultable.
- **Suppression** = suppression logique (`deleted: true`), visible par le super admin dans « Visiteurs supprimés ».
- **KPI discipolat mensuels** par personne (statut calculé ou statut manuel imposé).
- Ajout en masse d'**anciens** par un berger (`/visitors/bulk-ancien`).
- **Fidélisation** : taux de présence par berger / référent et vue admin de tous les référents.
- Filtres par plage de dates Du/Au et partage texte (WhatsApp / SMS / mail).""",
    },
    {
        "slug": "promotions-bergeries",
        "nom": "Promotions / Bergeries mensuelles",
        "routers": ["bergeries.py", "evangelisation.py"],
        "pages": ["BergeriesChoixPage", "BergeriesPublicPage", "SelectBergeriePage", "SelectBergeriePublicPage", "BergerieDashboardPage",
                  "AccesBergeriesAdminPage", "PublicBergerieDashboardPage", "PublicBergerieVisitorsPage", "PublicBergerieVisitorDetailPage",
                  "PublicBergerieVisitorsTablePage", "PublicBergerieSuiviDisciplesPage", "PublicBergerieReproductionPage",
                  "PublicBergerieMarquerPresencesPage", "StrategiesBergeriePage", "ComptesRendusBergeriePage",
                  "DashboardSuperviseurPromosPage", "MarquerPresenceBergersPage", "HistoriquePresenceBergersPage", "BergeriesLoginPage"],
        "collections": ["bergerie_objectifs", "bergerie_contacts", "bergerie_disciples", "comptes_rendus_bergerie", "berger_presences"],
        "description": """Chaque ville possède **12 bergeries de promotion** (Janvier → Décembre). Une bergerie regroupe toutes les personnes
dont `assigned_month` se termine par le mois concerné (toutes années confondues).

**Fonctionnement**
- Accès public par bergerie avec un identifiant du type « Bergerie de Septembre » et un code.
- Tableau de bord de la bergerie : nombre de personnes, présences, formations, statut disciple.
- **Objectifs** de la bergerie (par mois), **contacts** évangélisés, **reproduction** (multiplication).
- **Statut disciple** de chaque personne (oui / non / en cours).
- **Comptes rendus** de réunion de bergerie avec statistiques agrégées.
- **Présence des bergers** (présent, prière, commentaire) enregistrée par lot et historique.
- Dashboard superviseur promos : vue consolidée de toutes les promos de la ville.
- Outil de correction « Corriger » : replace chaque personne dans la promo de sa date de visite (ne force jamais toute
  la ville dans un seul mois).
- Export PDF des pages publiques.""",
    },
    {
        "slug": "discipolat",
        "nom": "Discipolat (Familles de disciple, Présence culte)",
        "routers": ["discipolat.py", "bergeries.py"],
        "pages": ["DiscipolatPage", "PresenceCultePage", "BergeriesDisciplesPage", "BergerieDiscipleDetailPage", "MembreBergerieDetailPage"],
        "collections": ["familles_disciple", "bergeries", "bergeries_disciples", "deleted_bergeries_disciples", "membres_disciples",
                        "kpi_membres_bergerie", "kpi_discipolat", "presences_culte", "objectifs_presence", "objectifs_multiplication",
                        "contacts_evangile", "bergerie_disciple_contacts"],
        "description": """Organisation du discipolat par ville.

**Hiérarchie** : Ville → **Famille de disciple** (nom + responsable, modifiables) → **Faiseurs de disciple**, c'est-à-dire
des **groupes de disciples** (`bergeries_disciples`, avec leurs membres `membres_disciples`) et/ou des **promotions**
mensuelles (`bergeries` de type promotion, membres = visiteurs du mois).
- Assigner / retirer un faiseur à une famille.
- Membres des groupes : coordonnées, profession, statut disciple, informations, KPI mensuels, statut manuel.
- **Statuts de discipolat** : Confirmé, Intermédiaire, Débutant, Non classé (calculés depuis les KPI).
- Le nombre de membres d'une promotion = visiteurs actifs de la ville dont le mois correspond (mois déduit du nom
  « Bergerie Avril » si non stocké).
- **Présence culte** : pour chaque famille / groupe et chaque dimanche, liste des membres présents + **objectif** de présence
  par semaine ; historique par groupe et par famille ; **export PDF** par date ou période.
- Objectifs de multiplication et contacts évangélisés des groupes.""",
    },
    {
        "slug": "familles-impact",
        "nom": "Familles d'Impact (FI)",
        "routers": ["fi.py", "fi_module.py"],
        "pages": ["FamillesImpactSelectVillePage", "FIDashboardPage", "FamillesImpactListePage", "FamilleImpactDetailNewPage", "FIRecensementPage",
                  "FIRemonteesPage", "TrouverMaFIPage", "IntroductionFIPage", "SecteursPage", "DashboardResponsableSecteurPage",
                  "AttributionPilotesPage", "AffectationResponsablesSecteurPage"],
        "collections": ["secteurs", "familles_impact", "membres_fi", "presences_fi", "fi_membres", "fi_pilotes", "fi_presences"],
        "description": """Petits groupes de maison qui se réunissent en semaine.

**Hiérarchie** : Ville → **Secteurs** (avec responsable de secteur) → **Familles d'Impact** (nom, adresse, coordonnées GPS,
jour/heure) → **Pilotes** et **Membres**.
- Recensement public d'une nouvelle FI, carte « Trouver ma FI » (la plus proche).
- Affectation d'un nouveau arrivant à une FI (`membres_fi.source = nouveau_arrivant`).
- **Présences** de chaque réunion (par membre ou nombre de présents) et historique par membre.
- Statistiques : par pilote, par secteur, superviseur, pasteur ; stats mensuelles ; indicateurs d'affectation.
- Deux générations de données coexistent : `membres_fi` / `presences_fi` (ancien) et `fi_membres` / `fi_pilotes` /
  `fi_presences` (nouveau module) — les deux sont lus pour les totaux.""",
    },
    {
        "slug": "evangelisation",
        "nom": "Évangélisation (Dynamique d'évangélisation)",
        "routers": ["evangelisation.py", "bergeries.py"],
        "pages": ["DynamiqueEvangelisationPage", "EvangelisationWorkspacePage", "EvangelisationRemontéesPage", "VueEvangelisationDashboardPage"],
        "collections": ["evangelisation_v2", "evangelisation_dates", "contacts_evangile"],
        "description": """Suivi des sorties d'évangélisation.

**Une sortie** (`evangelisation_v2`) : ville, date, type (église, bergerie / groupe de disciples, famille d'impact), groupe concerné,
nombre de **gagneurs d'âmes**, nombre de **personnes évangélisées**, nombre de **nouvelles naissances**, miracles / témoignages,
contacts récoltés.
- Saisie publique par lien (sans compte) ou depuis l'interface.
- Espace de travail par ville, remontées, dashboard KPI (totaux, par mois, par groupe, taux de nouvelles naissances).
- Contacts évangélisés suivis jusqu'à leur arrivée à l'église (`arrive_eglise`).""",
    },
    {
        "slug": "mpi",
        "nom": "MPI — Ministère de la prière",
        "routers": ["mpi.py"],
        "pages": ["MPIPage"],
        "collections": ["mpi_programmes", "mpi_planning", "mpi_chaine_priere", "mpi_stats_prieres"],
        "description": """Organisation de la prière.
- **Programmes de prière** avec planning de créneaux à remplir.
- **Chaîne de prière / tour de prière** par famille de disciple et par weekend : créneaux horaires attribués.
- **Stats prières** : saisie **hebdomadaire** des heures de Tour (objectif 6,25 h) et de Chaîne (objectif 24 h),
  agrégées par mois sur 12 mois avec % de réalisation et KPI annuels.""",
    },
    {
        "slug": "ministere-stars",
        "nom": "Ministère des Stars (serviteurs)",
        "routers": ["stars.py"],
        "pages": ["MinistereStarsLoginPage", "MinistereStarsDashboardPage", "MinistereStarsDepartementPage", "MinistereStarsPublicDashboardPage",
                  "SelectVilleStarsPage", "RecensementStarsPage", "RecensementStarsMerciPage", "RemonteeStarsPage", "AdminRemonteesPage",
                  "AgendaDepartementPage", "AgendaPublicFormPage", "MyPresentsPage"],
        "collections": ["stars", "stars_departements_custom", "stars_planning", "star_agendas", "stars_agenda_priere", "agenda_presences",
                        "badges_stars", "stars_remontees"],
        "description": """Gestion des serviteurs (« stars ») par département (MLA, Sono, Accueil, Régie, Sécurité… + départements personnalisés).
- **Star** : prénom, nom, jour / mois de naissance (pop-ups d'anniversaire), départements, ville, statut (actif…).
- Recensement public, stars multi-départements vs un seul département, statistiques.
- **Planning** hebdomadaire sur 52 semaines par département, détection de conflits (même star dans deux départements),
  KPI des stars en service ; modification protégée par le code **icc0102** ; export PDF par semaines / mois.
- **Agenda** de département (programmes, prière) avec **présences** et historique.
- **My Presents** : badgeage par QR code des stars présentes (historique des badges).
- **Remontées** / suggestions anonymes lues par pasteur et super admin.""",
    },
    {
        "slug": "ejp",
        "nom": "EJP — Église des Jeunes Prodiges",
        "routers": ["ejp.py"],
        "pages": ["EJPPage", "EJPCultesPage", "EJPPlanningExhortationPage"],
        "collections": ["ejp_cultes", "ejp_planning_exhortation"],
        "description": """Espace jeunesse.
- **Cultes** EJP avec fichier audio (lecture en streaming, requêtes Range).
- **Planning des exhortations** (date, orateur, thème) modifiable.""",
    },
    {
        "slug": "cultes-statistiques",
        "nom": "Statistiques de culte & analytics",
        "routers": ["analytics.py", "cities.py"],
        "pages": ["CulteStatsPage", "AnalyticsPage", "DashboardPage", "CitiesPage"],
        "collections": ["culte_stats", "cities"],
        "description": """- **Statistiques de culte** saisies par l'accueil : fidèles, nouveaux, enfants… par culte et par date, résumé global.
- **Analytics** : répartition par âge, par canal d'arrivée, promotions détaillées, tableau complet des visiteurs et des membres FI,
  présences du dimanche par date (NA / NC).
- **Villes** : création, renommage, suppression, statistiques complètes par ville.""",
    },
    {
        "slug": "dashboards-rapports",
        "nom": "Tableaux de bord Pasteur / Super Admin & rapport État des lieux",
        "routers": ["rapport.py", "analytics.py"],
        "pages": ["DashboardSuperAdminCompletPage", "DashboardPasteurPage", "DashboardSuperAdminPage", "GestionPermissionsDashboardPage",
                  "AccesSpecifiquesPage", "AccesBergersEglisePage", "BergersEglisePublicDashboardPage", "SelectVilleBergersEglisePage"],
        "collections": [],
        "description": """- Tableau de bord complet multi-villes (personnes reçues, promos, FI, évangélisation, stars, prière).
- Gestion des permissions d'affichage des tableaux de bord.
- **Rapport « État des lieux » (PDF)**, sur une période et une ville : personnes reçues (canaux, types, évolution mensuelle),
  discipolat (familles, statuts), prière (mensuel), Familles d'Impact (secteurs, membres, réunions, présences, détail par FI),
  évangélisation (sorties, gagneurs, évangélisées, nouvelles naissances, par mois / type / groupe), stars.
- Accès Bergers d'Église : statistiques publiques par ville.""",
    },
    {
        "slug": "acces-utilisateurs",
        "nom": "Gestion des accès & utilisateurs",
        "routers": ["auth.py"],
        "pages": ["LoginPage", "GestionAccesPage", "SelectDepartmentPage", "SelectAccountPage", "SelectVillePage", "SelectVilleBergersPage"],
        "collections": ["users"],
        "description": """- Connexion par nom d'utilisateur + mot de passe (JWT). Choix du département / compte / ville après connexion.
- Création, modification, suppression, blocage / déblocage d'utilisateurs, réinitialisation de mot de passe (super admin).
- Chaque utilisateur : rôle, ville, mois assignés (bergers), secteur / FI assignés, permissions et permissions de dashboard.
- Export Excel des identifiants (super admin).""",
    },
    {
        "slug": "notifications-assistant",
        "nom": "Notifications & assistante Audrey",
        "routers": ["notifications.py", "chatbot.py"],
        "pages": ["NotificationsPage"],
        "collections": ["notifications", "fcm_tokens"],
        "description": """- Notifications internes (lues / non lues) et notifications push Firebase programmées par le super admin, ciblées par rôle / module.
- Assistante virtuelle **Audrey** (chatbot) qui connaît les modules de l'application, avec session de conversation.""",
    },
    {
        "slug": "administration-donnees",
        "nom": "Administration des données",
        "routers": ["admin_data.py", "evangelisation.py", "analytics.py"],
        "pages": ["DatabaseExplorerPage", "AdminDataPage"],
        "collections": ["migrations"],
        "description": """- **Explorateur de base de données** : toutes les collections, recherche, filtre par mois, export JSON par collection.
- **Export complet JSON** : partie « par ville » (familles de disciple → promotions → personnes, groupes de disciples et membres,
  FI, présences, évangélisation, stars, utilisateurs) + toutes les collections brutes.
- **Export documentation** (ce fichier) et **export du code source** complet (frontend + backend).
- Import / export global, migrations automatiques exécutées une seule fois au démarrage (`migrations`).""",
    },
]
