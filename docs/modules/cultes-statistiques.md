# Statistiques de culte & analytics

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
