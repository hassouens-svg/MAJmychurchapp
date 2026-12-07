# Tableaux de bord Pasteur / Super Admin & rapport État des lieux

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
