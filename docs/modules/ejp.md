# EJP — Église des Jeunes Prodiges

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
