# Discipolat (Familles de disciple, Présence culte)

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
