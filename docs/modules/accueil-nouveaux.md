# Accueil & suivi des nouveaux (visiteurs)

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
