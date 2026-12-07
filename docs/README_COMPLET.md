# ICC BFC-ITALIE — Documentation complète du projet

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


_Documentation générée le 07/12/2026 12:52 UTC._


## Modules

- [Accueil & suivi des nouveaux (visiteurs)](docs/modules/accueil-nouveaux.md)
- [Promotions / Bergeries mensuelles](docs/modules/promotions-bergeries.md)
- [Discipolat (Familles de disciple, Présence culte)](docs/modules/discipolat.md)
- [Familles d'Impact (FI)](docs/modules/familles-impact.md)
- [Évangélisation (Dynamique d'évangélisation)](docs/modules/evangelisation.md)
- [MPI — Ministère de la prière](docs/modules/mpi.md)
- [Ministère des Stars (serviteurs)](docs/modules/ministere-stars.md)
- [EJP — Église des Jeunes Prodiges](docs/modules/ejp.md)
- [Statistiques de culte & analytics](docs/modules/cultes-statistiques.md)
- [Tableaux de bord Pasteur / Super Admin & rapport État des lieux](docs/modules/dashboards-rapports.md)
- [Gestion des accès & utilisateurs](docs/modules/acces-utilisateurs.md)
- [Notifications & assistante Audrey](docs/modules/notifications-assistant.md)
- [Administration des données](docs/modules/administration-donnees.md)

---

## Accueil & suivi des nouveaux (visiteurs)

## Fonctionnement et logique métier

Enregistrement et suivi de chaque personne qui vient à l'église.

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
- Filtres par plage de dates Du/Au et partage texte (WhatsApp / SMS / mail).

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| RegisterPage | /register | frontend/src/pages/RegisterPage.jsx |
| VisitorsPage | /visitors | frontend/src/pages/VisitorsPage.jsx |
| VisitorsTablePage | /visitors-table | frontend/src/pages/VisitorsTablePage.jsx |
| VisitorDetailPage | /visitor/:id | frontend/src/pages/VisitorDetailPage.jsx |
| MarquerPresencesPage | /marquer-presences | frontend/src/pages/MarquerPresencesPage.jsx |
| StoppedVisitorsPage | /stopped-visitors | frontend/src/pages/StoppedVisitorsPage.jsx |
| DeletedVisitorsPage | /deleted-visitors | frontend/src/pages/DeletedVisitorsPage.jsx |
| ReferentsPage | /referents | frontend/src/pages/ReferentsPage.jsx |
| PCNCPage | /pcnc, /pcnc/:classeId | frontend/src/pages/PCNCPage.jsx |
| SuiviDisciplesPage | /suivi-disciples | frontend/src/pages/SuiviDisciplesPage.jsx |
| ReproductionPage | /reproduction | frontend/src/pages/ReproductionPage.jsx |

## API (backend)


### backend/routers/visitors.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/visitors` | create_visitor |  |
| POST | `/api/visitors/public` | create_visitor_public | Créer un visiteur - Public (pour les bergeries) |
| GET | `/api/visitors/public/{visitor_id}` | get_visitor_public | Récupérer un visiteur - Public |
| PUT | `/api/visitors/public/{visitor_id}` | update_visitor_public | Mettre à jour un visiteur - Public |
| DELETE | `/api/visitors/public/{visitor_id}` | delete_visitor_public | Supprimer un visiteur - Public |
| POST | `/api/visitors/public/{visitor_id}/comment` | add_visitor_comment_public | Ajouter un commentaire - Public |
| POST | `/api/visitors/public/{visitor_id}/formation` | update_visitor_formation_public | Mettre à jour une formation - Public |
| POST | `/api/visitors/public/{visitor_id}/stop` | stop_visitor_tracking_public | Arrêter le suivi d'un visiteur - Public |
| POST | `/api/visitors/bulk-ancien` | create_bulk_ancien_visitors |  |
| GET | `/api/visitors` | get_visitors |  |
| GET | `/api/visitors/stopped` | get_stopped_visitors |  |
| GET | `/api/visitors/{visitor_id}` | get_visitor |  |
| PUT | `/api/visitors/{visitor_id}` | update_visitor |  |
| GET | `/api/visitors/deleted/all` | get_deleted_visitors | Get all deleted visitors (super_admin only) |
| DELETE | `/api/visitors/{visitor_id}` | delete_visitor | Delete a visitor (soft delete - mark as deleted) |
| POST | `/api/visitors/{visitor_id}/comment` | add_comment |  |
| POST | `/api/visitors/{visitor_id}/kpi` | save_kpi_discipolat | Enregistrer les KPIs Discipolat pour un visiteur pour un mois donné (PUBLIC) |
| GET | `/api/visitors/{visitor_id}/kpi` | get_visitor_kpis | Récupérer tous les KPIs d'un visiteur (PUBLIC) |
| GET | `/api/visitors/{visitor_id}/kpi/{mois}` | get_visitor_kpi_for_month | Récupérer le KPI d'un visiteur pour un mois spécifique (PUBLIC) |
| GET | `/api/visitors/kpi/all-statuses` | get_all_visitors_kpi_statuses | Récupérer les statuts KPI moyens de tous les visiteurs de la ville |
| POST | `/api/visitors/{visitor_id}/manual-status` | update_manual_status | Définir un statut manuel pour un visiteur (remplace le calcul automatique) |
| POST | `/api/visitors/{visitor_id}/presence` | add_presence |  |
| GET | `/api/presences/by-date` | get_presences_by_date | Get all presences for a specific date |
| POST | `/api/visitors/{visitor_id}/formation` | update_formation |  |
| POST | `/api/visitors/{visitor_id}/stop-tracking` | stop_tracking |  |

### backend/routers/fidelisation.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/fidelisation/referent` | get_referent_fidelisation | Get fidelisation rate for referent, responsable_promo, superviseur_promos, and promotions roles |
| GET | `/api/fidelisation/admin` | get_admin_fidelisation | Get fidelisation rates for all referents (admin view) |

### backend/routers/events.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/visitors/upload-photo` | upload_visitor_photo | Upload photo for a visitor |
| GET | `/api/uploads/{filename}` | get_uploaded_image | Serve uploaded images publicly (no authentication required) |
| POST | `/api/berger-presences/batch` | create_berger_presences_batch | Enregistrer plusieurs présences de bergers en une fois |
| GET | `/api/berger-presences` | get_berger_presences | Obtenir les présences des bergers pour une date donnée |
| GET | `/api/berger-presences/latest` | get_latest_berger_presences | Obtenir les dernières présences des bergers par promo pour pré-remplissage |

## Collections MongoDB

- `visitors`
- `visitor_kpis`
- `files`


---

## Promotions / Bergeries mensuelles

## Fonctionnement et logique métier

Chaque ville possède **12 bergeries de promotion** (Janvier → Décembre). Une bergerie regroupe toutes les personnes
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
- Export PDF des pages publiques.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| BergeriesChoixPage | /bergeries, /bergeries-choix | frontend/src/pages/BergeriesChoixPage.jsx |
| BergeriesPublicPage | /bergeries-promotions | frontend/src/pages/BergeriesPublicPage.jsx |
| SelectBergeriePage | /bergeries-select, /bergeries-dashboard | frontend/src/pages/SelectBergeriePage.jsx |
| SelectBergeriePublicPage | (composant interne) | frontend/src/pages/SelectBergeriePublicPage.jsx |
| BergerieDashboardPage | /admin/bergerie/dashboard | frontend/src/pages/BergerieDashboardPage.jsx |
| AccesBergeriesAdminPage | /admin/bergeries | frontend/src/pages/AccesBergeriesAdminPage.jsx |
| PublicBergerieDashboardPage | /bergerie/dashboard | frontend/src/pages/PublicBergerieDashboardPage.jsx |
| PublicBergerieVisitorsPage | /bergerie/visitors | frontend/src/pages/PublicBergerieVisitorsPage.jsx |
| PublicBergerieVisitorDetailPage | /bergerie/visitor/:id | frontend/src/pages/PublicBergerieVisitorDetailPage.jsx |
| PublicBergerieVisitorsTablePage | /bergerie/visitors-table | frontend/src/pages/PublicBergerieVisitorsTablePage.jsx |
| PublicBergerieSuiviDisciplesPage | /bergerie/suivi-disciples | frontend/src/pages/PublicBergerieSuiviDisciplesPage.jsx |
| PublicBergerieReproductionPage | /bergerie/reproduction | frontend/src/pages/PublicBergerieReproductionPage.jsx |
| PublicBergerieMarquerPresencesPage | /bergerie/marquer-presences | frontend/src/pages/PublicBergerieMarquerPresencesPage.jsx |
| StrategiesBergeriePage | /bergeries/strategies | frontend/src/pages/StrategiesBergeriePage.jsx |
| ComptesRendusBergeriePage | /comptes-rendus-bergerie | frontend/src/pages/ComptesRendusBergeriePage.jsx |
| DashboardSuperviseurPromosPage | /dashboard-superviseur-promos | frontend/src/pages/DashboardSuperviseurPromosPage.jsx |
| MarquerPresenceBergersPage | /berger-presences | frontend/src/pages/MarquerPresenceBergersPage.jsx |
| HistoriquePresenceBergersPage | /berger-presences/historique | frontend/src/pages/HistoriquePresenceBergersPage.jsx |
| BergeriesLoginPage | (composant interne) | frontend/src/pages/BergeriesLoginPage.jsx |

## API (backend)


### backend/routers/bergeries.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/bergerie/objectifs/{ville}/{bergerie_month}` | get_bergerie_objectifs | Récupérer tous les objectifs d'une bergerie |
| POST | `/api/bergerie/objectifs` | create_bergerie_objectif | Créer ou mettre à jour un objectif de bergerie |
| PUT | `/api/bergerie/objectifs/{objectif_id}` | update_bergerie_objectif | Mettre à jour un objectif |
| GET | `/api/bergerie/contacts/{ville}/{bergerie_month}` | get_bergerie_contacts | Récupérer tous les contacts d'une bergerie |
| POST | `/api/bergerie/contacts` | create_bergerie_contact | Ajouter un nouveau contact |
| GET | `/api/bergerie/public/contacts/{ville}/{bergerie_month}` | get_bergerie_contacts_public | Récupérer tous les contacts d'une bergerie - Public |
| POST | `/api/bergerie/public/contacts` | create_bergerie_contact_public | Ajouter un nouveau contact - Public |
| DELETE | `/api/bergerie/public/contacts/{contact_id}` | delete_bergerie_contact_public | Supprimer un contact - Public |
| GET | `/api/bergerie/public/objectifs/{ville}/{bergerie_month}` | get_bergerie_objectifs_public | Récupérer tous les objectifs d'une bergerie - Public |
| POST | `/api/bergerie/public/objectifs` | create_bergerie_objectif_public | Créer ou mettre à jour un objectif - Public |
| PUT | `/api/bergerie/public/objectifs/{objectif_id}` | update_bergerie_objectif_public | Mettre à jour un objectif - Public |
| POST | `/api/bergerie/public/disciples/{visitor_id}` | update_bergerie_disciple_public | Mettre à jour le statut disciple d'un visiteur - Public |
| GET | `/api/bergerie/public/reproduction/{ville}/{bergerie_month}` | get_bergerie_reproduction_data_public | Récupérer toutes les données de reproduction d'une bergerie - Public |
| PUT | `/api/bergerie/contacts/{contact_id}` | update_bergerie_contact | Mettre à jour un contact |
| DELETE | `/api/bergerie/contacts/{contact_id}` | delete_bergerie_contact | Supprimer un contact |
| GET | `/api/bergerie/disciples/{ville}/{bergerie_month}` | get_bergerie_disciples | Récupérer le statut disciple de tous les visiteurs d'une bergerie |
| POST | `/api/bergerie/disciples/{visitor_id}` | update_bergerie_disciple | Mettre à jour le statut disciple d'un visiteur |
| GET | `/api/bergerie/stats/evangelisation/{ville}` | get_bergerie_evangelisation_stats | Récupérer les statistiques d'évangélisation de toutes les bergeries d'une ville |
| GET | `/api/bergerie/reproduction/{ville}/{bergerie_month}` | get_bergerie_reproduction_data | Récupérer toutes les données de reproduction d'une bergerie |
| GET | `/api/bergerie/list/{ville}` | get_bergeries_list | Récupérer la liste des 12 bergeries d'une ville avec leurs stats |
| GET | `/api/bergerie/list-public/{ville}` | get_bergeries_list_public | Récupérer la liste des 12 bergeries d'une ville - Accès public sans authentification |
| GET | `/api/bergeries-disciples/list` | get_bergeries_disciples_list | Récupérer la liste des groupes de disciples - Public |
| POST | `/api/bergeries-disciples` | create_bergerie_disciple_direct | Créer une nouvelle bergerie (endpoint direct) |
| POST | `/api/bergeries-disciples/create` | create_bergerie_disciple | Créer une nouvelle bergerie manuellement |
| GET | `/api/bergeries-disciples/{bergerie_id}` | get_bergerie_disciple_info | Récupérer les infos d'un groupe de disciples par ID |
| PUT | `/api/bergeries-disciples/{bergerie_id}` | update_bergerie_disciple_v2 | Modifier une bergerie |
| DELETE | `/api/bergeries-disciples/{bergerie_id}` | delete_bergerie_disciple | Supprimer une bergerie et ses données associées |
| GET | `/api/bergeries-disciples/{bergerie_id}/membres` | get_bergerie_disciples_membres | Récupérer les membres d'un groupe de disciples |
| POST | `/api/bergeries-disciples/{bergerie_id}/membres` | add_membre_disciple | Ajouter un membre à un groupe de disciples |
| PUT | `/api/bergeries-disciples/membres/{membre_id}` | update_membre_disciple | Mettre à jour un membre |
| DELETE | `/api/bergeries-disciples/membres/{membre_id}` | delete_membre_disciple | Supprimer un membre |
| POST | `/api/bergeries-disciples/membres/{membre_id}/disciple` | update_membre_disciple_status | Mettre à jour le statut disciple d'un membre |
| POST | `/api/bergeries-disciples/{bergerie_id}/objectifs` | add_objectif_multiplication | Ajouter un objectif de multiplication |
| POST | `/api/bergeries-disciples/{bergerie_id}/contacts` | add_contact_evangile | Ajouter un contact évangélisé |
| GET | `/api/bergeries-disciples/{bergerie_id}/evangelisation-contacts` | get_bergerie_evangelisation_contacts | Récupérer les contacts évangélisation d'une bergerie (depuis les remontées) |
| PUT | `/api/bergeries-disciples/evangelisation-contacts/{contact_id}` | update_evangelisation_contact | Mettre à jour un contact (notamment le champ arrive_eglise) |
| DELETE | `/api/bergeries-disciples/evangelisation-contacts/{contact_id}` | delete_evangelisation_contact | Supprimer un contact |
| POST | `/api/bergeries-disciples/membres/{membre_id}/kpi` | save_membre_kpi | Enregistrer les KPIs pour un membre de bergerie (PUBLIC - pas de connexion requise) |
| GET | `/api/bergeries-disciples/membres/{membre_id}/kpi` | get_membre_kpis | Récupérer tous les KPIs d'un membre de bergerie |
| GET | `/api/bergeries-disciples/membres/{membre_id}/kpi/{mois}` | get_membre_kpi_for_month | Récupérer le KPI d'un membre pour un mois spécifique (PUBLIC) |
| POST | `/api/bergeries-disciples/membres/{membre_id}/manual-status` | update_membre_manual_status | Définir un statut manuel pour un membre de bergerie (PUBLIC) |
| POST | `/api/comptes-rendus/bergerie` | create_compte_rendu_bergerie | Créer un nouveau compte rendu pour une bergerie |
| GET | `/api/comptes-rendus/bergerie` | get_comptes_rendus_bergerie | Récupérer les comptes rendus avec filtres |
| GET | `/api/comptes-rendus/bergerie/{cr_id}` | get_compte_rendu_bergerie | Récupérer un compte rendu spécifique |
| PUT | `/api/comptes-rendus/bergerie/{cr_id}` | update_compte_rendu_bergerie | Modifier un compte rendu existant |
| DELETE | `/api/comptes-rendus/bergerie/{cr_id}` | delete_compte_rendu_bergerie | Supprimer un compte rendu |
| GET | `/api/comptes-rendus/bergerie/stats/resume` | get_comptes_rendus_stats | Récupérer les statistiques agrégées des comptes rendus |

### backend/routers/evangelisation.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/admin/database/stats` | get_database_stats | Obtenir les statistiques de toutes les collections |
| GET | `/api/admin/database/collections/list` | list_all_collections | Lister toutes les collections de la base de données avec leurs stats |
| GET | `/api/admin/database/{collection}` | get_collection_data | Obtenir les données d'une collection - TOUTES les collections sont accessibles |
| POST | `/api/admin/bergerie/sync-visitors` | sync_bergerie_visitors | Synchroniser les visiteurs d'une bergerie - corrige le assigned_month bergerie_month: Le mois de la bergerie (ex: "09" ou "2024-09") target_assigned_month: Le mois cible pour les visiteurs (ex: "2024-09") |
| POST | `/api/admin/bergerie/fix-visitors` | fix_bergerie_visitors | Corriger le assigned_month de visiteurs spécifiques |
| POST | `/api/admin/bergerie/fix-all` | fix_all_bergerie_visitors | 🔧 CORRECTION AUTOMATIQUE - Corrige TOUS les visiteurs d'une bergerie en un seul clic. - ville: La ville (ex: "Dijon") - bergerie_month: Le mois de la bergerie (ex: "09" pour septembre) - target_year: L'année cible (par défaut: année courante) Cette fonction: 1. Trouve tous les visiteurs de la ville qui n'ont pas le bon assigned_month 2. Les corrige tous automatiquement vers le format YYYY-MM correct Accessible aux: super_admin, pasteur, referent, responsable_promo |
| GET | `/api/fi/stats/pasteur` | get_stats_pasteur |  |
| GET | `/api/evangelisation/public/cities` | get_evangelisation_cities | Liste des villes pour l'évangélisation - Endpoint public |
| GET | `/api/evangelisation/public/bergeries/{ville}` | get_bergeries_for_evangelisation | Liste des bergeries par ville et type - Endpoint public |
| GET | `/api/evangelisation/public/familles/{ville}` | get_familles_for_evangelisation | Liste des familles d'impact par ville - Endpoint public |
| POST | `/api/evangelisation/public/submit` | submit_evangelisation_public | Soumettre des données d'évangélisation - Endpoint public (lien de remontées) |
| POST | `/api/evangelisation/submit` | submit_evangelisation | Soumettre des données d'évangélisation - Depuis l'interface (public aussi) |
| GET | `/api/evangelisation/data/{ville}` | get_evangelisation_data | Récupérer les données d'évangélisation - Endpoint public |
| GET | `/api/evangelisation/dashboard/{ville}` | get_evangelisation_dashboard | Dashboard évangélisation avec KPIs - Endpoint public |
| DELETE | `/api/evangelisation/record/{record_id}` | delete_evangelisation_record | Supprimer un enregistrement d'évangélisation - Endpoint public |
| PUT | `/api/evangelisation/record/{record_id}` | update_evangelisation_record | Modifier un enregistrement d'évangélisation |
| GET | `/api/evangelisation/record/{record_id}` | get_evangelisation_record | Récupérer un enregistrement d'évangélisation spécifique |
| GET | `/api/evangelisation/dates/{ville}` | get_evangelisation_dates | Récupérer toutes les dates uniques d'évangélisation pour une ville |
| GET | `/api/evangelisation/stats/{ville}` | get_evangelisation_stats_by_date | Récupérer les statistiques d'évangélisation pour une date spécifique |

## Collections MongoDB

- `bergerie_objectifs`
- `bergerie_contacts`
- `bergerie_disciples`
- `comptes_rendus_bergerie`
- `berger_presences`


---

## Discipolat (Familles de disciple, Présence culte)

## Fonctionnement et logique métier

Organisation du discipolat par ville.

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
- Objectifs de multiplication et contacts évangélisés des groupes.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| DiscipolatPage | /discipolat, /discipolat/:ville | frontend/src/pages/DiscipolatPage.jsx |
| PresenceCultePage | /discipolat/presence | frontend/src/pages/PresenceCultePage.jsx |
| BergeriesDisciplesPage | /bergeries-disciples | frontend/src/pages/BergeriesDisciplesPage.jsx |
| BergerieDiscipleDetailPage | /bergerie-disciple/:id | frontend/src/pages/BergerieDiscipleDetailPage.jsx |
| MembreBergerieDetailPage | /bergeries-disciples/:bergerieId/membre/:membreId | frontend/src/pages/MembreBergerieDetailPage.jsx |

## API (backend)


### backend/routers/discipolat.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/discipolat/stats-global` | get_discipolat_stats_global | Récupère les statistiques globales de discipolat pour les deux types de bergeries. Utilise discipolat_level des visiteurs et membres_disciples. |
| GET | `/api/discipolat/familles/{ville}` | get_familles_disciple_by_ville | Récupérer toutes les Familles de Disciple d'une ville avec leurs statistiques |
| POST | `/api/discipolat/familles` | create_famille_disciple | Créer une nouvelle Famille de Disciple |
| PUT | `/api/discipolat/familles/{famille_id}` | update_famille_disciple | Mettre à jour une Famille de Disciple |
| DELETE | `/api/discipolat/familles/{famille_id}` | delete_famille_disciple | Supprimer une Famille de Disciple |
| GET | `/api/discipolat/faiseurs/{ville}` | get_faiseurs_disciple_by_ville | Récupérer tous les Faiseurs de Disciple (groupes de disciple ET promotions) d'une ville |
| PUT | `/api/discipolat/faiseurs/{faiseur_id}/assign` | assign_faiseur_to_famille | Assigner un Faiseur de Disciple (groupe ou promotion) à une Famille de Disciple |
| PUT | `/api/discipolat/faiseurs/{faiseur_id}/unassign` | unassign_faiseur_from_famille | Retirer un Faiseur de Disciple d'une Famille |
| GET | `/api/discipolat/familles/{ville}/stats` | get_familles_stats | Retourne les stats de discipolat (Confirmé, Intermédiaire, Débutant, Non classé) par famille |
| GET | `/api/discipolat/promotion-membres/{groupe_id}` | get_promotion_membres | Récupérer les membres (visiteurs) d'une promotion/bergerie pour la présence culte. Pas d'authentification requise pour permettre l'accès depuis la page de présence. |
| POST | `/api/discipolat/presences` | save_presence | Enregistrer la présence pour un groupe à une date donnée |
| GET | `/api/discipolat/presences/{groupe_id}` | get_presences_groupe | Récupérer l'historique des présences pour un groupe |
| GET | `/api/discipolat/presences/famille/{famille_id}` | get_presences_famille | Récupérer l'historique des présences pour une famille entière |
| POST | `/api/discipolat/objectifs` | save_objectif | Enregistrer ou mettre à jour un objectif de présence par semaine (date) |
| GET | `/api/discipolat/objectifs/{ville}` | get_objectifs | Récupérer tous les objectifs de présence pour une ville |

### backend/routers/bergeries.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/bergerie/objectifs/{ville}/{bergerie_month}` | get_bergerie_objectifs | Récupérer tous les objectifs d'une bergerie |
| POST | `/api/bergerie/objectifs` | create_bergerie_objectif | Créer ou mettre à jour un objectif de bergerie |
| PUT | `/api/bergerie/objectifs/{objectif_id}` | update_bergerie_objectif | Mettre à jour un objectif |
| GET | `/api/bergerie/contacts/{ville}/{bergerie_month}` | get_bergerie_contacts | Récupérer tous les contacts d'une bergerie |
| POST | `/api/bergerie/contacts` | create_bergerie_contact | Ajouter un nouveau contact |
| GET | `/api/bergerie/public/contacts/{ville}/{bergerie_month}` | get_bergerie_contacts_public | Récupérer tous les contacts d'une bergerie - Public |
| POST | `/api/bergerie/public/contacts` | create_bergerie_contact_public | Ajouter un nouveau contact - Public |
| DELETE | `/api/bergerie/public/contacts/{contact_id}` | delete_bergerie_contact_public | Supprimer un contact - Public |
| GET | `/api/bergerie/public/objectifs/{ville}/{bergerie_month}` | get_bergerie_objectifs_public | Récupérer tous les objectifs d'une bergerie - Public |
| POST | `/api/bergerie/public/objectifs` | create_bergerie_objectif_public | Créer ou mettre à jour un objectif - Public |
| PUT | `/api/bergerie/public/objectifs/{objectif_id}` | update_bergerie_objectif_public | Mettre à jour un objectif - Public |
| POST | `/api/bergerie/public/disciples/{visitor_id}` | update_bergerie_disciple_public | Mettre à jour le statut disciple d'un visiteur - Public |
| GET | `/api/bergerie/public/reproduction/{ville}/{bergerie_month}` | get_bergerie_reproduction_data_public | Récupérer toutes les données de reproduction d'une bergerie - Public |
| PUT | `/api/bergerie/contacts/{contact_id}` | update_bergerie_contact | Mettre à jour un contact |
| DELETE | `/api/bergerie/contacts/{contact_id}` | delete_bergerie_contact | Supprimer un contact |
| GET | `/api/bergerie/disciples/{ville}/{bergerie_month}` | get_bergerie_disciples | Récupérer le statut disciple de tous les visiteurs d'une bergerie |
| POST | `/api/bergerie/disciples/{visitor_id}` | update_bergerie_disciple | Mettre à jour le statut disciple d'un visiteur |
| GET | `/api/bergerie/stats/evangelisation/{ville}` | get_bergerie_evangelisation_stats | Récupérer les statistiques d'évangélisation de toutes les bergeries d'une ville |
| GET | `/api/bergerie/reproduction/{ville}/{bergerie_month}` | get_bergerie_reproduction_data | Récupérer toutes les données de reproduction d'une bergerie |
| GET | `/api/bergerie/list/{ville}` | get_bergeries_list | Récupérer la liste des 12 bergeries d'une ville avec leurs stats |
| GET | `/api/bergerie/list-public/{ville}` | get_bergeries_list_public | Récupérer la liste des 12 bergeries d'une ville - Accès public sans authentification |
| GET | `/api/bergeries-disciples/list` | get_bergeries_disciples_list | Récupérer la liste des groupes de disciples - Public |
| POST | `/api/bergeries-disciples` | create_bergerie_disciple_direct | Créer une nouvelle bergerie (endpoint direct) |
| POST | `/api/bergeries-disciples/create` | create_bergerie_disciple | Créer une nouvelle bergerie manuellement |
| GET | `/api/bergeries-disciples/{bergerie_id}` | get_bergerie_disciple_info | Récupérer les infos d'un groupe de disciples par ID |
| PUT | `/api/bergeries-disciples/{bergerie_id}` | update_bergerie_disciple_v2 | Modifier une bergerie |
| DELETE | `/api/bergeries-disciples/{bergerie_id}` | delete_bergerie_disciple | Supprimer une bergerie et ses données associées |
| GET | `/api/bergeries-disciples/{bergerie_id}/membres` | get_bergerie_disciples_membres | Récupérer les membres d'un groupe de disciples |
| POST | `/api/bergeries-disciples/{bergerie_id}/membres` | add_membre_disciple | Ajouter un membre à un groupe de disciples |
| PUT | `/api/bergeries-disciples/membres/{membre_id}` | update_membre_disciple | Mettre à jour un membre |
| DELETE | `/api/bergeries-disciples/membres/{membre_id}` | delete_membre_disciple | Supprimer un membre |
| POST | `/api/bergeries-disciples/membres/{membre_id}/disciple` | update_membre_disciple_status | Mettre à jour le statut disciple d'un membre |
| POST | `/api/bergeries-disciples/{bergerie_id}/objectifs` | add_objectif_multiplication | Ajouter un objectif de multiplication |
| POST | `/api/bergeries-disciples/{bergerie_id}/contacts` | add_contact_evangile | Ajouter un contact évangélisé |
| GET | `/api/bergeries-disciples/{bergerie_id}/evangelisation-contacts` | get_bergerie_evangelisation_contacts | Récupérer les contacts évangélisation d'une bergerie (depuis les remontées) |
| PUT | `/api/bergeries-disciples/evangelisation-contacts/{contact_id}` | update_evangelisation_contact | Mettre à jour un contact (notamment le champ arrive_eglise) |
| DELETE | `/api/bergeries-disciples/evangelisation-contacts/{contact_id}` | delete_evangelisation_contact | Supprimer un contact |
| POST | `/api/bergeries-disciples/membres/{membre_id}/kpi` | save_membre_kpi | Enregistrer les KPIs pour un membre de bergerie (PUBLIC - pas de connexion requise) |
| GET | `/api/bergeries-disciples/membres/{membre_id}/kpi` | get_membre_kpis | Récupérer tous les KPIs d'un membre de bergerie |
| GET | `/api/bergeries-disciples/membres/{membre_id}/kpi/{mois}` | get_membre_kpi_for_month | Récupérer le KPI d'un membre pour un mois spécifique (PUBLIC) |
| POST | `/api/bergeries-disciples/membres/{membre_id}/manual-status` | update_membre_manual_status | Définir un statut manuel pour un membre de bergerie (PUBLIC) |
| POST | `/api/comptes-rendus/bergerie` | create_compte_rendu_bergerie | Créer un nouveau compte rendu pour une bergerie |
| GET | `/api/comptes-rendus/bergerie` | get_comptes_rendus_bergerie | Récupérer les comptes rendus avec filtres |
| GET | `/api/comptes-rendus/bergerie/{cr_id}` | get_compte_rendu_bergerie | Récupérer un compte rendu spécifique |
| PUT | `/api/comptes-rendus/bergerie/{cr_id}` | update_compte_rendu_bergerie | Modifier un compte rendu existant |
| DELETE | `/api/comptes-rendus/bergerie/{cr_id}` | delete_compte_rendu_bergerie | Supprimer un compte rendu |
| GET | `/api/comptes-rendus/bergerie/stats/resume` | get_comptes_rendus_stats | Récupérer les statistiques agrégées des comptes rendus |

## Collections MongoDB

- `familles_disciple`
- `bergeries`
- `bergeries_disciples`
- `deleted_bergeries_disciples`
- `membres_disciples`
- `kpi_membres_bergerie`
- `kpi_discipolat`
- `presences_culte`
- `objectifs_presence`
- `objectifs_multiplication`
- `contacts_evangile`
- `bergerie_disciple_contacts`


---

## Familles d'Impact (FI)

## Fonctionnement et logique métier

Petits groupes de maison qui se réunissent en semaine.

**Hiérarchie** : Ville → **Secteurs** (avec responsable de secteur) → **Familles d'Impact** (nom, adresse, coordonnées GPS,
jour/heure) → **Pilotes** et **Membres**.
- Recensement public d'une nouvelle FI, carte « Trouver ma FI » (la plus proche).
- Affectation d'un nouveau arrivant à une FI (`membres_fi.source = nouveau_arrivant`).
- **Présences** de chaque réunion (par membre ou nombre de présents) et historique par membre.
- Statistiques : par pilote, par secteur, superviseur, pasteur ; stats mensuelles ; indicateurs d'affectation.
- Deux générations de données coexistent : `membres_fi` / `presences_fi` (ancien) et `fi_membres` / `fi_pilotes` /
  `fi_presences` (nouveau module) — les deux sont lus pour les totaux.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| FamillesImpactSelectVillePage | /familles-impact | frontend/src/pages/FamillesImpactSelectVillePage.jsx |
| FIDashboardPage | /familles-impact/dashboard, /familles-impact/dashboard/:ville | frontend/src/pages/FIDashboardPage.jsx |
| FamillesImpactListePage | /familles-impact/:ville | frontend/src/pages/FamillesImpactListePage.jsx |
| FamilleImpactDetailNewPage | /familles-impact/:ville/:fiId | frontend/src/pages/FamilleImpactDetailNewPage.jsx |
| FIRecensementPage | /fi/recensement | frontend/src/pages/FIRecensementPage.jsx |
| FIRemonteesPage | /fi/remontees | frontend/src/pages/FIRemonteesPage.jsx |
| TrouverMaFIPage | /trouver-ma-fi | frontend/src/pages/TrouverMaFIPage.jsx |
| IntroductionFIPage | /introduction-fi, /introduction-fi | frontend/src/pages/IntroductionFIPage.jsx |
| SecteursPage | /familles-impact/secteurs | frontend/src/pages/SecteursPage.jsx |
| DashboardResponsableSecteurPage | /familles-impact/dashboard-responsable-secteur | frontend/src/pages/DashboardResponsableSecteurPage.jsx |
| AttributionPilotesPage | /attribution-pilotes | frontend/src/pages/AttributionPilotesPage.jsx |
| AffectationResponsablesSecteurPage | /affectation-responsables-secteur | frontend/src/pages/AffectationResponsablesSecteurPage.jsx |

## API (backend)


### backend/routers/fi.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/fi/secteurs` | create_secteur |  |
| GET | `/api/fi/secteurs` | get_secteurs |  |
| PUT | `/api/fi/secteurs/{secteur_id}` | update_secteur |  |
| DELETE | `/api/fi/secteurs/{secteur_id}` | delete_secteur |  |
| POST | `/api/fi/familles-impact` | create_famille_impact |  |
| GET | `/api/fi/familles-impact` | get_familles_impact |  |
| GET | `/api/fi/familles-impact/{fi_id}` | get_famille_impact |  |
| GET | `/api/public/fi/all` | get_all_fi_public | Get all FI with addresses (public access for finding nearest FI) |
| PUT | `/api/fi/familles-impact/{fi_id}` | update_famille_impact |  |
| DELETE | `/api/fi/familles-impact/{fi_id}` | delete_famille_impact |  |
| POST | `/api/fi/membres` | create_membre_fi |  |
| GET | `/api/fi/membres` | get_membres_fi |  |
| DELETE | `/api/fi/membres/{membre_id}` | delete_membre_fi |  |
| POST | `/api/fi/presences` | create_presence_fi |  |
| GET | `/api/fi/presences` | get_presences_fi |  |
| POST | `/api/fi/affecter-visiteur` | affecter_visiteur_to_fi |  |
| GET | `/api/fi/indicateurs/affectation` | get_indicateurs_affectation |  |
| GET | `/api/fi/stats/pilote` | get_stats_pilote |  |
| GET | `/api/fi/stats/secteur` | get_stats_secteur |  |
| GET | `/api/fi/stats/superviseur` | get_stats_superviseur |  |
| GET | `/api/debug/data-structure` | debug_data_structure | Debug endpoint to check data structure in production |
| GET | `/api/debug/bergerie-visitors/{ville}/{bergerie_month}` | debug_bergerie_visitors | Debug endpoint public pour voir les visiteurs d'une bergerie |
| GET | `/api/debug/visitors-by-user` | debug_visitors_by_user | Debug endpoint pour voir quels visiteurs un utilisateur peut voir |
| POST | `/api/admin/fix-visitors-assigned-month` | fix_visitors_assigned_month | Corriger le assigned_month des visiteurs pour qu'ils apparaissent dans la liste d'un berger. - target_month: le mois cible au format "YYYY-MM" (ex: "2024-09") - visitor_ids: liste optionnelle d'IDs de visiteurs à corriger. Si vide, corrige tous les visiteurs de la ville qui ont été créés après le 1er du mois cible mais ont un mauvais assigned_month |
| GET | `/api/admin/visitors-without-match/{month}` | get_visitors_without_match | Trouver les visiteurs qui ne correspondent pas à un mois donné. month: le mois au format "MM" (ex: "09" pour septembre) |

### backend/routers/fi_module.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/fi-module/villes/{ville}/familles` | get_fi_by_ville | Récupère toutes les FI d'une ville avec leurs stats |
| GET | `/api/fi-module/familles/{fi_id}` | get_fi_detail | Récupère les détails d'une FI avec membres, pilotes, et historique |
| POST | `/api/fi-module/recensement` | recensement_fi | Crée une nouvelle FI via le formulaire de recensement public |
| GET | `/api/fi-module/toutes` | get_toutes_fi | Récupère toutes les FI de toutes les villes |
| POST | `/api/fi-module/presences` | enregistrer_presences | Enregistre les présences d'une réunion FI |
| POST | `/api/fi-module/membres` | ajouter_membre_fi | Ajoute un membre à une FI |
| PUT | `/api/fi-module/familles/{fi_id}` | modifier_fi | Modifie les informations d'une FI |
| POST | `/api/fi-module/familles/{fi_id}/pilotes` | ajouter_pilote_fi | Ajoute un pilote à une FI |
| GET | `/api/fi-module/membres/{membre_id}/presences` | get_membre_presences | Récupère l'historique des présences d'un membre |
| DELETE | `/api/fi-module/familles/{fi_id}` | delete_fi | Supprime une FI et toutes ses données associées (membres, présences, pilotes) |
| GET | `/api/fi-module/dashboard` | get_fi_dashboard | Dashboard avec stats globales FI |
| GET | `/api/fi-module/stats-mensuelles` | get_fi_stats_mensuelles | Statistiques mensuelles pour les graphiques du dashboard |
| GET | `/api/fi-module/presences/date/{date}` | get_presences_by_date | Récupère les présences pour une date donnée avec stats détaillées |
| GET | `/api/fi-module/carte` | get_fi_carte | Récupère toutes les FI avec infos complètes pour la carte interactive |
| DELETE | `/api/fi-module/membres/{membre_id}` | supprimer_membre_fi | Supprime un membre d'une FI |

## Collections MongoDB

- `secteurs`
- `familles_impact`
- `membres_fi`
- `presences_fi`
- `fi_membres`
- `fi_pilotes`
- `fi_presences`


---

## Évangélisation (Dynamique d'évangélisation)

## Fonctionnement et logique métier

Suivi des sorties d'évangélisation.

**Une sortie** (`evangelisation_v2`) : ville, date, type (église, bergerie / groupe de disciples, famille d'impact), groupe concerné,
nombre de **gagneurs d'âmes**, nombre de **personnes évangélisées**, nombre de **nouvelles naissances**, miracles / témoignages,
contacts récoltés.
- Saisie publique par lien (sans compte) ou depuis l'interface.
- Espace de travail par ville, remontées, dashboard KPI (totaux, par mois, par groupe, taux de nouvelles naissances).
- Contacts évangélisés suivis jusqu'à leur arrivée à l'église (`arrive_eglise`).

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| DynamiqueEvangelisationPage | /dynamique-evangelisation | frontend/src/pages/DynamiqueEvangelisationPage.jsx |
| EvangelisationWorkspacePage | /evangelisation/workspace/:ville | frontend/src/pages/EvangelisationWorkspacePage.jsx |
| EvangelisationRemontéesPage | /evangelisation/remontees | frontend/src/pages/EvangelisationRemontéesPage.jsx |
| VueEvangelisationDashboardPage | /vue-evangelisation | frontend/src/pages/VueEvangelisationDashboardPage.jsx |

## API (backend)


### backend/routers/evangelisation.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/admin/database/stats` | get_database_stats | Obtenir les statistiques de toutes les collections |
| GET | `/api/admin/database/collections/list` | list_all_collections | Lister toutes les collections de la base de données avec leurs stats |
| GET | `/api/admin/database/{collection}` | get_collection_data | Obtenir les données d'une collection - TOUTES les collections sont accessibles |
| POST | `/api/admin/bergerie/sync-visitors` | sync_bergerie_visitors | Synchroniser les visiteurs d'une bergerie - corrige le assigned_month bergerie_month: Le mois de la bergerie (ex: "09" ou "2024-09") target_assigned_month: Le mois cible pour les visiteurs (ex: "2024-09") |
| POST | `/api/admin/bergerie/fix-visitors` | fix_bergerie_visitors | Corriger le assigned_month de visiteurs spécifiques |
| POST | `/api/admin/bergerie/fix-all` | fix_all_bergerie_visitors | 🔧 CORRECTION AUTOMATIQUE - Corrige TOUS les visiteurs d'une bergerie en un seul clic. - ville: La ville (ex: "Dijon") - bergerie_month: Le mois de la bergerie (ex: "09" pour septembre) - target_year: L'année cible (par défaut: année courante) Cette fonction: 1. Trouve tous les visiteurs de la ville qui n'ont pas le bon assigned_month 2. Les corrige tous automatiquement vers le format YYYY-MM correct Accessible aux: super_admin, pasteur, referent, responsable_promo |
| GET | `/api/fi/stats/pasteur` | get_stats_pasteur |  |
| GET | `/api/evangelisation/public/cities` | get_evangelisation_cities | Liste des villes pour l'évangélisation - Endpoint public |
| GET | `/api/evangelisation/public/bergeries/{ville}` | get_bergeries_for_evangelisation | Liste des bergeries par ville et type - Endpoint public |
| GET | `/api/evangelisation/public/familles/{ville}` | get_familles_for_evangelisation | Liste des familles d'impact par ville - Endpoint public |
| POST | `/api/evangelisation/public/submit` | submit_evangelisation_public | Soumettre des données d'évangélisation - Endpoint public (lien de remontées) |
| POST | `/api/evangelisation/submit` | submit_evangelisation | Soumettre des données d'évangélisation - Depuis l'interface (public aussi) |
| GET | `/api/evangelisation/data/{ville}` | get_evangelisation_data | Récupérer les données d'évangélisation - Endpoint public |
| GET | `/api/evangelisation/dashboard/{ville}` | get_evangelisation_dashboard | Dashboard évangélisation avec KPIs - Endpoint public |
| DELETE | `/api/evangelisation/record/{record_id}` | delete_evangelisation_record | Supprimer un enregistrement d'évangélisation - Endpoint public |
| PUT | `/api/evangelisation/record/{record_id}` | update_evangelisation_record | Modifier un enregistrement d'évangélisation |
| GET | `/api/evangelisation/record/{record_id}` | get_evangelisation_record | Récupérer un enregistrement d'évangélisation spécifique |
| GET | `/api/evangelisation/dates/{ville}` | get_evangelisation_dates | Récupérer toutes les dates uniques d'évangélisation pour une ville |
| GET | `/api/evangelisation/stats/{ville}` | get_evangelisation_stats_by_date | Récupérer les statistiques d'évangélisation pour une date spécifique |

### backend/routers/bergeries.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/bergerie/objectifs/{ville}/{bergerie_month}` | get_bergerie_objectifs | Récupérer tous les objectifs d'une bergerie |
| POST | `/api/bergerie/objectifs` | create_bergerie_objectif | Créer ou mettre à jour un objectif de bergerie |
| PUT | `/api/bergerie/objectifs/{objectif_id}` | update_bergerie_objectif | Mettre à jour un objectif |
| GET | `/api/bergerie/contacts/{ville}/{bergerie_month}` | get_bergerie_contacts | Récupérer tous les contacts d'une bergerie |
| POST | `/api/bergerie/contacts` | create_bergerie_contact | Ajouter un nouveau contact |
| GET | `/api/bergerie/public/contacts/{ville}/{bergerie_month}` | get_bergerie_contacts_public | Récupérer tous les contacts d'une bergerie - Public |
| POST | `/api/bergerie/public/contacts` | create_bergerie_contact_public | Ajouter un nouveau contact - Public |
| DELETE | `/api/bergerie/public/contacts/{contact_id}` | delete_bergerie_contact_public | Supprimer un contact - Public |
| GET | `/api/bergerie/public/objectifs/{ville}/{bergerie_month}` | get_bergerie_objectifs_public | Récupérer tous les objectifs d'une bergerie - Public |
| POST | `/api/bergerie/public/objectifs` | create_bergerie_objectif_public | Créer ou mettre à jour un objectif - Public |
| PUT | `/api/bergerie/public/objectifs/{objectif_id}` | update_bergerie_objectif_public | Mettre à jour un objectif - Public |
| POST | `/api/bergerie/public/disciples/{visitor_id}` | update_bergerie_disciple_public | Mettre à jour le statut disciple d'un visiteur - Public |
| GET | `/api/bergerie/public/reproduction/{ville}/{bergerie_month}` | get_bergerie_reproduction_data_public | Récupérer toutes les données de reproduction d'une bergerie - Public |
| PUT | `/api/bergerie/contacts/{contact_id}` | update_bergerie_contact | Mettre à jour un contact |
| DELETE | `/api/bergerie/contacts/{contact_id}` | delete_bergerie_contact | Supprimer un contact |
| GET | `/api/bergerie/disciples/{ville}/{bergerie_month}` | get_bergerie_disciples | Récupérer le statut disciple de tous les visiteurs d'une bergerie |
| POST | `/api/bergerie/disciples/{visitor_id}` | update_bergerie_disciple | Mettre à jour le statut disciple d'un visiteur |
| GET | `/api/bergerie/stats/evangelisation/{ville}` | get_bergerie_evangelisation_stats | Récupérer les statistiques d'évangélisation de toutes les bergeries d'une ville |
| GET | `/api/bergerie/reproduction/{ville}/{bergerie_month}` | get_bergerie_reproduction_data | Récupérer toutes les données de reproduction d'une bergerie |
| GET | `/api/bergerie/list/{ville}` | get_bergeries_list | Récupérer la liste des 12 bergeries d'une ville avec leurs stats |
| GET | `/api/bergerie/list-public/{ville}` | get_bergeries_list_public | Récupérer la liste des 12 bergeries d'une ville - Accès public sans authentification |
| GET | `/api/bergeries-disciples/list` | get_bergeries_disciples_list | Récupérer la liste des groupes de disciples - Public |
| POST | `/api/bergeries-disciples` | create_bergerie_disciple_direct | Créer une nouvelle bergerie (endpoint direct) |
| POST | `/api/bergeries-disciples/create` | create_bergerie_disciple | Créer une nouvelle bergerie manuellement |
| GET | `/api/bergeries-disciples/{bergerie_id}` | get_bergerie_disciple_info | Récupérer les infos d'un groupe de disciples par ID |
| PUT | `/api/bergeries-disciples/{bergerie_id}` | update_bergerie_disciple_v2 | Modifier une bergerie |
| DELETE | `/api/bergeries-disciples/{bergerie_id}` | delete_bergerie_disciple | Supprimer une bergerie et ses données associées |
| GET | `/api/bergeries-disciples/{bergerie_id}/membres` | get_bergerie_disciples_membres | Récupérer les membres d'un groupe de disciples |
| POST | `/api/bergeries-disciples/{bergerie_id}/membres` | add_membre_disciple | Ajouter un membre à un groupe de disciples |
| PUT | `/api/bergeries-disciples/membres/{membre_id}` | update_membre_disciple | Mettre à jour un membre |
| DELETE | `/api/bergeries-disciples/membres/{membre_id}` | delete_membre_disciple | Supprimer un membre |
| POST | `/api/bergeries-disciples/membres/{membre_id}/disciple` | update_membre_disciple_status | Mettre à jour le statut disciple d'un membre |
| POST | `/api/bergeries-disciples/{bergerie_id}/objectifs` | add_objectif_multiplication | Ajouter un objectif de multiplication |
| POST | `/api/bergeries-disciples/{bergerie_id}/contacts` | add_contact_evangile | Ajouter un contact évangélisé |
| GET | `/api/bergeries-disciples/{bergerie_id}/evangelisation-contacts` | get_bergerie_evangelisation_contacts | Récupérer les contacts évangélisation d'une bergerie (depuis les remontées) |
| PUT | `/api/bergeries-disciples/evangelisation-contacts/{contact_id}` | update_evangelisation_contact | Mettre à jour un contact (notamment le champ arrive_eglise) |
| DELETE | `/api/bergeries-disciples/evangelisation-contacts/{contact_id}` | delete_evangelisation_contact | Supprimer un contact |
| POST | `/api/bergeries-disciples/membres/{membre_id}/kpi` | save_membre_kpi | Enregistrer les KPIs pour un membre de bergerie (PUBLIC - pas de connexion requise) |
| GET | `/api/bergeries-disciples/membres/{membre_id}/kpi` | get_membre_kpis | Récupérer tous les KPIs d'un membre de bergerie |
| GET | `/api/bergeries-disciples/membres/{membre_id}/kpi/{mois}` | get_membre_kpi_for_month | Récupérer le KPI d'un membre pour un mois spécifique (PUBLIC) |
| POST | `/api/bergeries-disciples/membres/{membre_id}/manual-status` | update_membre_manual_status | Définir un statut manuel pour un membre de bergerie (PUBLIC) |
| POST | `/api/comptes-rendus/bergerie` | create_compte_rendu_bergerie | Créer un nouveau compte rendu pour une bergerie |
| GET | `/api/comptes-rendus/bergerie` | get_comptes_rendus_bergerie | Récupérer les comptes rendus avec filtres |
| GET | `/api/comptes-rendus/bergerie/{cr_id}` | get_compte_rendu_bergerie | Récupérer un compte rendu spécifique |
| PUT | `/api/comptes-rendus/bergerie/{cr_id}` | update_compte_rendu_bergerie | Modifier un compte rendu existant |
| DELETE | `/api/comptes-rendus/bergerie/{cr_id}` | delete_compte_rendu_bergerie | Supprimer un compte rendu |
| GET | `/api/comptes-rendus/bergerie/stats/resume` | get_comptes_rendus_stats | Récupérer les statistiques agrégées des comptes rendus |

## Collections MongoDB

- `evangelisation_v2`
- `evangelisation_dates`
- `contacts_evangile`


---

## MPI — Ministère de la prière

## Fonctionnement et logique métier

Organisation de la prière.
- **Programmes de prière** avec planning de créneaux à remplir.
- **Chaîne de prière / tour de prière** par famille de disciple et par weekend : créneaux horaires attribués.
- **Stats prières** : saisie **hebdomadaire** des heures de Tour (objectif 6,25 h) et de Chaîne (objectif 24 h),
  agrégées par mois sur 12 mois avec % de réalisation et KPI annuels.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| MPIPage | /mpi | frontend/src/pages/MPIPage.jsx |

## API (backend)


### backend/routers/mpi.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/mpi/programmes` | get_mpi_programmes | Récupérer tous les programmes de prière |
| POST | `/api/mpi/programmes` | create_mpi_programme | Créer un nouveau programme de prière |
| DELETE | `/api/mpi/programmes/{programme_id}` | delete_mpi_programme | Supprimer un programme de prière |
| GET | `/api/mpi/programmes/{programme_id}/planning` | get_mpi_planning | Récupérer le planning d'un programme |
| PUT | `/api/mpi/programmes/{programme_id}/planning` | update_mpi_planning | Mettre à jour un créneau du planning |
| GET | `/api/mpi/chaine-priere/{famille_id}` | get_chaine_priere_famille | Récupérer le planning de chaîne/tour de prière pour une famille de disciple |
| GET | `/api/mpi/all-planning/{ville}` | get_all_planning_ville | Récupérer tous les plannings d'une ville, avec filtres optionnels |
| POST | `/api/mpi/chaine-priere/slot` | add_chaine_priere_slot | Ajouter un créneau de chaîne de prière |
| DELETE | `/api/mpi/chaine-priere/slot/{slot_id}` | delete_chaine_priere_slot | Supprimer un créneau de chaîne de prière |
| PUT | `/api/mpi/chaine-priere/slot/{slot_id}` | update_chaine_priere_slot | Modifier un créneau de chaîne de prière |
| GET | `/api/mpi/weekends-disponibles/{ville}` | get_weekends_disponibles | Récupérer la liste des weekends qui ont des plannings |
| POST | `/api/mpi/stats-prieres` | save_stats_prieres | Enregistrer les stats de prière pour un mois |
| GET | `/api/mpi/stats-prieres/{ville}` | get_stats_prieres | Récupérer les stats de prière par ville et année |

## Collections MongoDB

- `mpi_programmes`
- `mpi_planning`
- `mpi_chaine_priere`
- `mpi_stats_prieres`


---

## Ministère des Stars (serviteurs)

## Fonctionnement et logique métier

Gestion des serviteurs (« stars ») par département (MLA, Sono, Accueil, Régie, Sécurité… + départements personnalisés).
- **Star** : prénom, nom, jour / mois de naissance (pop-ups d'anniversaire), départements, ville, statut (actif…).
- Recensement public, stars multi-départements vs un seul département, statistiques.
- **Planning** hebdomadaire sur 52 semaines par département, détection de conflits (même star dans deux départements),
  KPI des stars en service ; modification protégée par le code **icc0102** ; export PDF par semaines / mois.
- **Agenda** de département (programmes, prière) avec **présences** et historique.
- **My Presents** : badgeage par QR code des stars présentes (historique des badges).
- **Remontées** / suggestions anonymes lues par pasteur et super admin.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| MinistereStarsLoginPage | /ministere-stars-login | frontend/src/pages/MinistereStarsLoginPage.jsx |
| MinistereStarsDashboardPage | /ministere-stars/dashboard, /ministere-stars/:ville | frontend/src/pages/MinistereStarsDashboardPage.jsx |
| MinistereStarsDepartementPage | /ministere-stars/departement/:departement | frontend/src/pages/MinistereStarsDepartementPage.jsx |
| MinistereStarsPublicDashboardPage | (composant interne) | frontend/src/pages/MinistereStarsPublicDashboardPage.jsx |
| SelectVilleStarsPage | /select-ville-stars | frontend/src/pages/SelectVilleStarsPage.jsx |
| RecensementStarsPage | /recensement-stars | frontend/src/pages/RecensementStarsPage.jsx |
| RecensementStarsMerciPage | /recensement-stars/merci | frontend/src/pages/RecensementStarsMerciPage.jsx |
| RemonteeStarsPage | /remontee-stars | frontend/src/pages/RemonteeStarsPage.jsx |
| AdminRemonteesPage | /admin/remontees-stars | frontend/src/pages/AdminRemonteesPage.jsx |
| AgendaDepartementPage | /agenda-departement/:departement | frontend/src/pages/AgendaDepartementPage.jsx |
| AgendaPublicFormPage | /agenda-public | frontend/src/pages/AgendaPublicFormPage.jsx |
| MyPresentsPage | /my-presents | frontend/src/pages/MyPresentsPage.jsx |

## API (backend)


### backend/routers/stars.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/stars` | create_star | Créer une star (admin authentifié) |
| POST | `/api/stars/public/register` | create_star_public | Créer une star (recensement public - sans authentification) |
| GET | `/api/stars` | get_stars | Récupérer toutes les stars (avec permissions) |
| GET | `/api/stars/departement/{departement}` | get_stars_by_departement | Récupérer les stars d'un département spécifique |
| GET | `/api/stars/multi-departements` | get_stars_multi_departements | Récupérer les stars qui servent dans plusieurs départements |
| GET | `/api/stars/single-departement` | get_stars_single_departement | Récupérer les stars qui servent dans un seul département |
| GET | `/api/stars/public/single-departement` | get_stars_single_departement_public | Récupérer les stars qui servent dans un seul département (public) |
| GET | `/api/stars/list` | get_stars_list | Récupérer la liste des stars avec filtres optionnels (statut, ville) |
| POST | `/api/stars/badge` | badge_star | Badger une star (public - pas d'authentification). Enregistre la présence avec date, heure, minute. |
| GET | `/api/stars/badges` | get_badges | Récupérer l'historique des badges (public en lecture) |
| DELETE | `/api/stars/badges/{badge_id}` | delete_badge | Supprimer un badge (superadmin uniquement) |
| GET | `/api/stars/public/list` | get_stars_public_list | Récupérer la liste des stars pour le badgeage (public - pas d'auth) |
| POST | `/api/stars/remontees` | create_remontee_stars | Créer une remontée/suggestion (public, sans authentification) |
| GET | `/api/stars/remontees` | get_remontees_stars | Récupérer les remontées - pasteur et super_admin uniquement |
| PUT | `/api/stars/remontees/{remontee_id}/read` | mark_remontee_read | Marquer une remontée comme lue |
| DELETE | `/api/stars/remontees/{remontee_id}` | delete_remontee | Supprimer une remontée |
| GET | `/api/stars/anniversaires` | get_anniversaires | Récupérer les anniversaires à venir (accessible publiquement) |
| PUT | `/api/stars/{star_id}` | update_star | Mettre à jour une star |
| DELETE | `/api/stars/{star_id}` | delete_star | Supprimer une star |
| DELETE | `/api/stars/public/{star_id}` | delete_star_public | Supprimer une star (accès public) |
| GET | `/api/stars/stats/overview` | get_stars_stats | Statistiques globales des stars |
| GET | `/api/stars/public/stats/overview` | get_stars_stats_public | Statistiques globales des stars - Accès public |
| GET | `/api/stars/public/multi-departements` | get_stars_multi_departements_public | Récupérer les stars qui servent dans plusieurs départements - Accès public |
| GET | `/api/stars/public/departement/{departement}` | get_stars_by_departement_public | Récupérer les stars d'un département spécifique - Accès public |
| GET | `/api/stars/planning/global` | get_global_planning | Récupérer le planning global de tous les départements pour une semaine donnée |
| GET | `/api/stars/planning/{departement}` | get_department_plannings | Récupérer tous les plannings d'un département (avec filtre année optionnel) |
| GET | `/api/stars/planning/{departement}/{semaine}/{annee}` | get_planning | Récupérer le planning d'une semaine spécifique |
| POST | `/api/stars/planning` | create_or_update_planning | Créer ou mettre à jour un planning - respo_departement peut modifier |
| DELETE | `/api/stars/planning/{departement}/{semaine}/{annee}` | delete_planning | Supprimer un planning - respo_departement peut supprimer |
| GET | `/api/stars/check-conflict` | check_star_conflict | Vérifier si une star est déjà programmée dans un autre département pour la même semaine |
| GET | `/api/stars/service-stats/{semaine}/{annee}` | get_stars_service_stats | Récupérer les KPIs des stars en service pour une semaine donnée (tous départements) |
| GET | `/api/stars/service-overview/{annee}` | get_stars_service_overview | Récupérer un aperçu des stats de service pour toutes les semaines d'une année |
| GET | `/api/stars/agenda/global` | get_global_agenda | Récupérer l'agenda global de tous les départements pour un mois donné (temps de prière + activités) |
| GET | `/api/stars/departements-custom` | get_custom_departements | Récupérer les départements personnalisés (authentifié) |
| GET | `/api/stars/departements-custom-public` | get_custom_departements_public | Récupérer les départements personnalisés (accès public) |
| POST | `/api/stars/departements-custom` | create_custom_departement | Créer un nouveau département personnalisé (authentifié) |
| POST | `/api/stars/departements-custom-public` | create_custom_departement_public | Créer un nouveau département personnalisé (accès public) |
| PUT | `/api/stars/planning-public/{departement}/{semaine}/{annee}` | update_planning_public | Mettre à jour un planning de manière publique (sans authentification) |
| GET | `/api/stars/public/stats` | get_stars_public_stats | Récupérer les statistiques des Stars - Accès public |
| GET | `/api/stars/public/multi-departements` | get_stars_public_multi_departements | Récupérer les stars servant dans plusieurs départements - Accès public |
| GET | `/api/stars/public/list` | get_stars_public_list_v2 | Récupérer la liste des stars - Accès public |
| GET | `/api/bergers-eglise/public/stats` | get_bergers_eglise_public_stats | Récupérer les statistiques globales pour un Berger d'Église - Accès public |
| GET | `/api/public/bergerie/list/{ville}` | get_public_bergerie_list | Récupérer la liste des bergeries pour une ville - Accès public |
| POST | `/api/stars/agenda-priere` | save_priere_config | Sauvegarder/Mettre à jour la configuration du temps de prière d'un département |
| POST | `/api/stars/agenda-public` | create_agenda_entry_public | Créer une entrée dans l'agenda (accès public via formulaire) |
| GET | `/api/stars/agenda/{departement}` | get_agenda_departement | Récupérer l'agenda d'un département |
| POST | `/api/stars/agenda/{departement}` | create_agenda_entry | Créer une entrée dans l'agenda d'un département (authentifié) |
| PUT | `/api/stars/agenda/entry/{entry_id}/statut` | update_agenda_statut | Mettre à jour le statut d'une entrée d'agenda (authentifié) |
| PUT | `/api/stars/agenda-public/entry/{entry_id}/statut` | update_agenda_statut_public | Mettre à jour le statut d'une entrée d'agenda (public) |
| DELETE | `/api/stars/agenda/entry/{entry_id}` | delete_agenda_entry | Supprimer une entrée d'agenda |
| GET | `/api/planning/check-conflicts` | check_planning_conflicts | Vérifier les conflits avec les agendas des départements pour une date donnée |
| POST | `/api/stars/agenda-presences` | save_agenda_presence | Enregistrer les présences pour un programme d'agenda (prière ou activité) |
| GET | `/api/stars/agenda-presences/{departement}` | get_agenda_presences | Récupérer l'historique des présences d'un département |
| POST | `/api/stars/verify-planning-code` | verify_planning_code | Vérifier le code de modification du planning |
| GET | `/api/stars/planning-public/{departement}` | get_department_plannings_public | Récupérer les plannings d'un département (accès public en lecture) |

## Collections MongoDB

- `stars`
- `stars_departements_custom`
- `stars_planning`
- `star_agendas`
- `stars_agenda_priere`
- `agenda_presences`
- `badges_stars`
- `stars_remontees`


---

## EJP — Église des Jeunes Prodiges

## Fonctionnement et logique métier

Espace jeunesse.
- **Cultes** EJP avec fichier audio (lecture en streaming, requêtes Range).
- **Planning des exhortations** (date, orateur, thème) modifiable.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| EJPPage | /ejp | frontend/src/pages/EJPPage.jsx |
| EJPCultesPage | /ejp/cultes | frontend/src/pages/EJPCultesPage.jsx |
| EJPPlanningExhortationPage | /ejp/planning-exhortation | frontend/src/pages/EJPPlanningExhortationPage.jsx |

## API (backend)


### backend/routers/ejp.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/ejp/cultes` | get_ejp_cultes | Récupérer la liste des cultes EJP |
| POST | `/api/ejp/cultes` | add_ejp_culte | Ajouter un culte EJP avec audio |
| GET | `/api/ejp/cultes/{culte_id}/audio` | get_ejp_culte_audio | Récupérer l'audio d'un culte EJP avec support Range Requests pour mobile Safari/iOS |
| DELETE | `/api/ejp/cultes/{culte_id}` | delete_ejp_culte | Supprimer un culte EJP |
| GET | `/api/ejp/planning-exhortation` | get_ejp_planning | Récupérer le planning des exhortations EJP |
| POST | `/api/ejp/planning-exhortation` | add_ejp_exhortation | Ajouter une exhortation au planning |
| PUT | `/api/ejp/planning-exhortation/{exhortation_id}` | update_ejp_exhortation | Modifier une exhortation |
| DELETE | `/api/ejp/planning-exhortation/{exhortation_id}` | delete_ejp_exhortation | Supprimer une exhortation |

## Collections MongoDB

- `ejp_cultes`
- `ejp_planning_exhortation`


---

## Statistiques de culte & analytics

## Fonctionnement et logique métier

- **Statistiques de culte** saisies par l'accueil : fidèles, nouveaux, enfants… par culte et par date, résumé global.
- **Analytics** : répartition par âge, par canal d'arrivée, promotions détaillées, tableau complet des visiteurs et des membres FI,
  présences du dimanche par date (NA / NC).
- **Villes** : création, renommage, suppression, statistiques complètes par ville.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| CulteStatsPage | /culte-stats | frontend/src/pages/CulteStatsPage.jsx |
| AnalyticsPage | /analytics | frontend/src/pages/AnalyticsPage.jsx |
| DashboardPage | /dashboard | frontend/src/pages/DashboardPage.jsx |
| CitiesPage | /cities | frontend/src/pages/CitiesPage.jsx |

## API (backend)


### backend/routers/analytics.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/analytics/stats` | get_stats |  |
| GET | `/api/analytics/export` | export_excel |  |
| GET | `/api/analytics/promotions-detailed` | get_promotions_detailed | Get detailed promotions analytics for Super Admin/Pasteur with: - Fidélisation par promo (TOUTES les promos) - Filtres mois/année appliqués sur les PRÉSENCES et données, pas sur les promos - Total NA vs NC vs DP - Canal d'arrivée (4 canaux spécifiques) - Détails quotidiens par date |
| GET | `/api/analytics/visitors-table` | get_visitors_table | Get complete visitors table with all details for Super Admin/Pasteur |
| GET | `/api/analytics/fi-detailed` | get_fi_detailed | Get detailed FI analytics with: - Nombre de secteurs, FI, membres - Évolution par secteur - Fidélisation par FI (filtrée par date si spécifiée) |
| GET | `/api/analytics/membres-table` | get_membres_table | Get complete membres table with presences for Super Admin/Pasteur |
| GET | `/api/analytics/presences-dimanche` | get_presences_dimanche | Get presences dimanche aggregated by date with NA/NC breakdown |
| POST | `/api/culte-stats` | create_culte_stats | Create culte statistics - Accueil, Pasteur, and Responsable Église can create for their city |
| GET | `/api/culte-stats` | get_culte_stats | Get culte statistics with filters |
| GET | `/api/culte-stats/{stat_id}` | get_culte_stat | Get a single culte stat |
| PUT | `/api/culte-stats/{stat_id}` | update_culte_stats | Update culte statistics - Accueil and Super Admin |
| DELETE | `/api/culte-stats/{stat_id}` | delete_culte_stats | Delete culte statistics - Super Admin and Pasteur |
| GET | `/api/culte-stats/summary/all` | get_culte_stats_summary | Get aggregated summary of culte stats for dashboards |
| GET | `/api/admin/export-all-data` | export_all_data | Export all database data - Super Admin only |
| POST | `/api/admin/import-all-data` | import_all_data | Import all database data - Super Admin only |
| GET | `/api/` | root |  |
| GET | `/api/analytics/age-distribution` | get_age_distribution | Get age range distribution for visitors |
| GET | `/api/analytics/arrival-channel-distribution` | get_arrival_channel_distribution | Get arrival channel distribution for visitors |
| POST | `/api/admin/generate-missing-passwords` | generate_missing_passwords | Generate new passwords for all users who don't have plain_password stored Accessible only to super_admin |
| GET | `/api/admin/export-credentials` | export_credentials | Export all user credentials (logins and passwords) to Excel Accessible only to super_admin |
| POST | `/api/admin/migrate-presences` | migrate_presences | Endpoint pour migrer les présences mal attribuées (jeudi dans dimanche) Accessible uniquement aux super_admin |

### backend/routers/cities.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/cities` | create_city |  |
| GET | `/api/cities` | get_cities |  |
| GET | `/api/cities/public` | get_cities_public | Get list of cities with countries - Public endpoint |
| POST | `/api/cities/initialize` | initialize_cities | Initialize all cities with their countries - Creates cities if they don't exist |
| PUT | `/api/cities/{city_id}` | update_city | Update city name (Admin only) |
| DELETE | `/api/cities/{city_id}` | delete_city | Delete a city (Admin only) |
| GET | `/api/cities/{city_id}/stats` | get_city_stats | Get comprehensive statistics for a specific city with year/month filters |
| POST | `/api/init` | init_data | Initialize default data |

## Collections MongoDB

- `culte_stats`
- `cities`


---

## Tableaux de bord Pasteur / Super Admin & rapport État des lieux

## Fonctionnement et logique métier

- Tableau de bord complet multi-villes (personnes reçues, promos, FI, évangélisation, stars, prière).
- Gestion des permissions d'affichage des tableaux de bord.
- **Rapport « État des lieux » (PDF)**, sur une période et une ville : personnes reçues (canaux, types, évolution mensuelle),
  discipolat (familles, statuts), prière (mensuel), Familles d'Impact (secteurs, membres, réunions, présences, détail par FI),
  évangélisation (sorties, gagneurs, évangélisées, nouvelles naissances, par mois / type / groupe), stars.
- Accès Bergers d'Église : statistiques publiques par ville.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| DashboardSuperAdminCompletPage | /dashboard-pasteur, /dashboard-superadmin, /dashboard-superadmin-complet | frontend/src/pages/DashboardSuperAdminCompletPage.jsx |
| DashboardPasteurPage | (composant interne) | frontend/src/pages/DashboardPasteurPage.jsx |
| DashboardSuperAdminPage | (composant interne) | frontend/src/pages/DashboardSuperAdminPage.jsx |
| GestionPermissionsDashboardPage | /gestion-permissions-dashboard | frontend/src/pages/GestionPermissionsDashboardPage.jsx |
| AccesSpecifiquesPage | /acces-specifiques | frontend/src/pages/AccesSpecifiquesPage.jsx |
| AccesBergersEglisePage | /acces-bergers-eglise | frontend/src/pages/AccesBergersEglisePage.jsx |
| BergersEglisePublicDashboardPage | (composant interne) | frontend/src/pages/BergersEglisePublicDashboardPage.jsx |
| SelectVilleBergersEglisePage | /select-ville-bergers-eglise | frontend/src/pages/SelectVilleBergersEglisePage.jsx |

## API (backend)


### backend/routers/rapport.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/rapport/etat-lieux` | get_etat_lieux | Générer les données pour le rapport État des Lieux de l'Église |

### backend/routers/analytics.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/analytics/stats` | get_stats |  |
| GET | `/api/analytics/export` | export_excel |  |
| GET | `/api/analytics/promotions-detailed` | get_promotions_detailed | Get detailed promotions analytics for Super Admin/Pasteur with: - Fidélisation par promo (TOUTES les promos) - Filtres mois/année appliqués sur les PRÉSENCES et données, pas sur les promos - Total NA vs NC vs DP - Canal d'arrivée (4 canaux spécifiques) - Détails quotidiens par date |
| GET | `/api/analytics/visitors-table` | get_visitors_table | Get complete visitors table with all details for Super Admin/Pasteur |
| GET | `/api/analytics/fi-detailed` | get_fi_detailed | Get detailed FI analytics with: - Nombre de secteurs, FI, membres - Évolution par secteur - Fidélisation par FI (filtrée par date si spécifiée) |
| GET | `/api/analytics/membres-table` | get_membres_table | Get complete membres table with presences for Super Admin/Pasteur |
| GET | `/api/analytics/presences-dimanche` | get_presences_dimanche | Get presences dimanche aggregated by date with NA/NC breakdown |
| POST | `/api/culte-stats` | create_culte_stats | Create culte statistics - Accueil, Pasteur, and Responsable Église can create for their city |
| GET | `/api/culte-stats` | get_culte_stats | Get culte statistics with filters |
| GET | `/api/culte-stats/{stat_id}` | get_culte_stat | Get a single culte stat |
| PUT | `/api/culte-stats/{stat_id}` | update_culte_stats | Update culte statistics - Accueil and Super Admin |
| DELETE | `/api/culte-stats/{stat_id}` | delete_culte_stats | Delete culte statistics - Super Admin and Pasteur |
| GET | `/api/culte-stats/summary/all` | get_culte_stats_summary | Get aggregated summary of culte stats for dashboards |
| GET | `/api/admin/export-all-data` | export_all_data | Export all database data - Super Admin only |
| POST | `/api/admin/import-all-data` | import_all_data | Import all database data - Super Admin only |
| GET | `/api/` | root |  |
| GET | `/api/analytics/age-distribution` | get_age_distribution | Get age range distribution for visitors |
| GET | `/api/analytics/arrival-channel-distribution` | get_arrival_channel_distribution | Get arrival channel distribution for visitors |
| POST | `/api/admin/generate-missing-passwords` | generate_missing_passwords | Generate new passwords for all users who don't have plain_password stored Accessible only to super_admin |
| GET | `/api/admin/export-credentials` | export_credentials | Export all user credentials (logins and passwords) to Excel Accessible only to super_admin |
| POST | `/api/admin/migrate-presences` | migrate_presences | Endpoint pour migrer les présences mal attribuées (jeudi dans dimanche) Accessible uniquement aux super_admin |


---

## Gestion des accès & utilisateurs

## Fonctionnement et logique métier

- Connexion par nom d'utilisateur + mot de passe (JWT). Choix du département / compte / ville après connexion.
- Création, modification, suppression, blocage / déblocage d'utilisateurs, réinitialisation de mot de passe (super admin).
- Chaque utilisateur : rôle, ville, mois assignés (bergers), secteur / FI assignés, permissions et permissions de dashboard.
- Export Excel des identifiants (super admin).

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| LoginPage | /login | frontend/src/pages/LoginPage.jsx |
| GestionAccesPage | /gestion-acces | frontend/src/pages/GestionAccesPage.jsx |
| SelectDepartmentPage | /select-department | frontend/src/pages/SelectDepartmentPage.jsx |
| SelectAccountPage | /select-account | frontend/src/pages/SelectAccountPage.jsx |
| SelectVillePage | /select-ville | frontend/src/pages/SelectVillePage.jsx |
| SelectVilleBergersPage | (composant interne) | frontend/src/pages/SelectVilleBergersPage.jsx |

## API (backend)


### backend/routers/auth.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/auth/login` | login |  |
| POST | `/api/auth/register` | register_visitor | Public registration form for new visitors |
| POST | `/api/users` | create_user | Create a new user - Super Admin can create any role, others can create referents only |
| POST | `/api/users/referent` | create_referent | Legacy endpoint for creating referents - redirects to /users |
| GET | `/api/users/referents` | get_referents |  |
| PUT | `/api/users/{user_id}` | update_user | Update user information |
| DELETE | `/api/users/{user_id}` | delete_user | Delete a user (Admin only) |
| PUT | `/api/users/{user_id}/block` | block_user | Block a user (Super Admin only) |
| PUT | `/api/users/{user_id}/unblock` | unblock_user | Unblock a user (Super Admin only) |
| PUT | `/api/users/{user_id}/reset-password` | reset_user_password | Reset user password (Super Admin only) |

## Collections MongoDB

- `users`


---

## Notifications & assistante Audrey

## Fonctionnement et logique métier

- Notifications internes (lues / non lues) et notifications push Firebase programmées par le super admin, ciblées par rôle / module.
- Assistante virtuelle **Audrey** (chatbot) qui connaît les modules de l'application, avec session de conversation.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| NotificationsPage | /notifications | frontend/src/pages/NotificationsPage.jsx |

## API (backend)


### backend/routers/notifications.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/notifications` | get_notifications | Get notifications for current user |
| PUT | `/api/notifications/{notification_id}/read` | mark_notification_read | Mark notification as read |
| POST | `/api/notifications/generate` | generate_notifications | Generate automated notifications (Admin/Supervisor only) |
| POST | `/api/notifications/register-token` | register_fcm_token | Enregistrer le token FCM d'un utilisateur |
| POST | `/api/notifications/create` | create_notification | Créer une notification (superadmin seulement) |
| POST | `/api/notifications/{notification_id}/send` | send_notification | Envoyer une notification maintenant |
| GET | `/api/notifications` | get_notifications | Récupérer l'historique des notifications (superadmin uniquement) |
| GET | `/api/notifications/my-notifications` | get_my_notifications | Récupérer les notifications d'un utilisateur |
| DELETE | `/api/notifications/{notification_id}` | delete_notification | Supprimer une notification |

### backend/routers/chatbot.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/chatbot/message` | chatbot_message | Endpoint pour le chatbot IA - public |

## Collections MongoDB

- `notifications`
- `fcm_tokens`


---

## Administration des données

## Fonctionnement et logique métier

- **Explorateur de base de données** : toutes les collections, recherche, filtre par mois, export JSON par collection.
- **Export complet JSON** : partie « par ville » (familles de disciple → promotions → personnes, groupes de disciples et membres,
  FI, présences, évangélisation, stars, utilisateurs) + toutes les collections brutes.
- **Export documentation** (ce fichier) et **export du code source** complet (frontend + backend).
- Import / export global, migrations automatiques exécutées une seule fois au démarrage (`migrations`).

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| DatabaseExplorerPage | /admin/database | frontend/src/pages/DatabaseExplorerPage.jsx |
| AdminDataPage | /admin-data | frontend/src/pages/AdminDataPage.jsx |

## API (backend)


### backend/routers/admin_data.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/admin/export/full` | export_full_database | Stream every document of every collection as one consolidated JSON file. |
| POST | `/api/admin/visitors/fix-promos` | fix_promos_endpoint |  |
| GET | `/api/admin/export/code` | export_source_code | Download the complete source code (frontend + backend) with documentation as a zip. |
| GET | `/api/admin/export/documentation` | export_documentation | Download the full functional + technical README of the project. |

### backend/routers/evangelisation.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/admin/database/stats` | get_database_stats | Obtenir les statistiques de toutes les collections |
| GET | `/api/admin/database/collections/list` | list_all_collections | Lister toutes les collections de la base de données avec leurs stats |
| GET | `/api/admin/database/{collection}` | get_collection_data | Obtenir les données d'une collection - TOUTES les collections sont accessibles |
| POST | `/api/admin/bergerie/sync-visitors` | sync_bergerie_visitors | Synchroniser les visiteurs d'une bergerie - corrige le assigned_month bergerie_month: Le mois de la bergerie (ex: "09" ou "2024-09") target_assigned_month: Le mois cible pour les visiteurs (ex: "2024-09") |
| POST | `/api/admin/bergerie/fix-visitors` | fix_bergerie_visitors | Corriger le assigned_month de visiteurs spécifiques |
| POST | `/api/admin/bergerie/fix-all` | fix_all_bergerie_visitors | 🔧 CORRECTION AUTOMATIQUE - Corrige TOUS les visiteurs d'une bergerie en un seul clic. - ville: La ville (ex: "Dijon") - bergerie_month: Le mois de la bergerie (ex: "09" pour septembre) - target_year: L'année cible (par défaut: année courante) Cette fonction: 1. Trouve tous les visiteurs de la ville qui n'ont pas le bon assigned_month 2. Les corrige tous automatiquement vers le format YYYY-MM correct Accessible aux: super_admin, pasteur, referent, responsable_promo |
| GET | `/api/fi/stats/pasteur` | get_stats_pasteur |  |
| GET | `/api/evangelisation/public/cities` | get_evangelisation_cities | Liste des villes pour l'évangélisation - Endpoint public |
| GET | `/api/evangelisation/public/bergeries/{ville}` | get_bergeries_for_evangelisation | Liste des bergeries par ville et type - Endpoint public |
| GET | `/api/evangelisation/public/familles/{ville}` | get_familles_for_evangelisation | Liste des familles d'impact par ville - Endpoint public |
| POST | `/api/evangelisation/public/submit` | submit_evangelisation_public | Soumettre des données d'évangélisation - Endpoint public (lien de remontées) |
| POST | `/api/evangelisation/submit` | submit_evangelisation | Soumettre des données d'évangélisation - Depuis l'interface (public aussi) |
| GET | `/api/evangelisation/data/{ville}` | get_evangelisation_data | Récupérer les données d'évangélisation - Endpoint public |
| GET | `/api/evangelisation/dashboard/{ville}` | get_evangelisation_dashboard | Dashboard évangélisation avec KPIs - Endpoint public |
| DELETE | `/api/evangelisation/record/{record_id}` | delete_evangelisation_record | Supprimer un enregistrement d'évangélisation - Endpoint public |
| PUT | `/api/evangelisation/record/{record_id}` | update_evangelisation_record | Modifier un enregistrement d'évangélisation |
| GET | `/api/evangelisation/record/{record_id}` | get_evangelisation_record | Récupérer un enregistrement d'évangélisation spécifique |
| GET | `/api/evangelisation/dates/{ville}` | get_evangelisation_dates | Récupérer toutes les dates uniques d'évangélisation pour une ville |
| GET | `/api/evangelisation/stats/{ville}` | get_evangelisation_stats_by_date | Récupérer les statistiques d'évangélisation pour une date spécifique |

### backend/routers/analytics.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/analytics/stats` | get_stats |  |
| GET | `/api/analytics/export` | export_excel |  |
| GET | `/api/analytics/promotions-detailed` | get_promotions_detailed | Get detailed promotions analytics for Super Admin/Pasteur with: - Fidélisation par promo (TOUTES les promos) - Filtres mois/année appliqués sur les PRÉSENCES et données, pas sur les promos - Total NA vs NC vs DP - Canal d'arrivée (4 canaux spécifiques) - Détails quotidiens par date |
| GET | `/api/analytics/visitors-table` | get_visitors_table | Get complete visitors table with all details for Super Admin/Pasteur |
| GET | `/api/analytics/fi-detailed` | get_fi_detailed | Get detailed FI analytics with: - Nombre de secteurs, FI, membres - Évolution par secteur - Fidélisation par FI (filtrée par date si spécifiée) |
| GET | `/api/analytics/membres-table` | get_membres_table | Get complete membres table with presences for Super Admin/Pasteur |
| GET | `/api/analytics/presences-dimanche` | get_presences_dimanche | Get presences dimanche aggregated by date with NA/NC breakdown |
| POST | `/api/culte-stats` | create_culte_stats | Create culte statistics - Accueil, Pasteur, and Responsable Église can create for their city |
| GET | `/api/culte-stats` | get_culte_stats | Get culte statistics with filters |
| GET | `/api/culte-stats/{stat_id}` | get_culte_stat | Get a single culte stat |
| PUT | `/api/culte-stats/{stat_id}` | update_culte_stats | Update culte statistics - Accueil and Super Admin |
| DELETE | `/api/culte-stats/{stat_id}` | delete_culte_stats | Delete culte statistics - Super Admin and Pasteur |
| GET | `/api/culte-stats/summary/all` | get_culte_stats_summary | Get aggregated summary of culte stats for dashboards |
| GET | `/api/admin/export-all-data` | export_all_data | Export all database data - Super Admin only |
| POST | `/api/admin/import-all-data` | import_all_data | Import all database data - Super Admin only |
| GET | `/api/` | root |  |
| GET | `/api/analytics/age-distribution` | get_age_distribution | Get age range distribution for visitors |
| GET | `/api/analytics/arrival-channel-distribution` | get_arrival_channel_distribution | Get arrival channel distribution for visitors |
| POST | `/api/admin/generate-missing-passwords` | generate_missing_passwords | Generate new passwords for all users who don't have plain_password stored Accessible only to super_admin |
| GET | `/api/admin/export-credentials` | export_credentials | Export all user credentials (logins and passwords) to Excel Accessible only to super_admin |
| POST | `/api/admin/migrate-presences` | migrate_presences | Endpoint pour migrer les présences mal attribuées (jeudi dans dimanche) Accessible uniquement aux super_admin |

## Collections MongoDB

- `migrations`


---

## Recréer le projet
1. Frontend : `cd frontend && yarn install && yarn start` (définir `REACT_APP_BACKEND_URL`).
2. Backend : `cd backend && pip install -r requirements.txt && uvicorn server:app --host 0.0.0.0 --port 8001`
   (définir les variables de `backend/.env.example`).
3. MongoDB : importer l'export complet JSON (Super Admin → Base de données → Export complet JSON) collection par collection.
4. Les modèles de données Pydantic sont dans `backend/models/schemas.py`.
