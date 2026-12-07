# Administration des données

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
