# Ministère des Stars (serviteurs)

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
