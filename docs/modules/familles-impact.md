# Familles d'Impact (FI)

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
