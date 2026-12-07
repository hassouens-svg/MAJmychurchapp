# MPI — Ministère de la prière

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
