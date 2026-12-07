# Promotions / Bergeries mensuelles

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
