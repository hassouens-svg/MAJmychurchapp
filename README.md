# MyChurchApp v2 — ICC BFC-Italie

Refonte de l'application de gestion d'église d'**Impact Centre Chrétien Bourgogne-Franche-Comté & Italie**
(accueil des nouveaux, promotions / bergeries, discipolat, Familles d'Impact, évangélisation, MPI,
Ministère des Stars, EJP, statistiques et tableaux de bord).

Le module **MyEventChurch** (événements, RSVP, projets) a été retiré.

## Structure

| Dossier | Contenu |
|---|---|
| `src/` | Application React 19 (Vite, Tailwind, shadcn/ui) — 89 pages |
| `public/` | Logo, manifeste PWA, PDF de sujets de prière, service worker Firebase |
| `backend/` | API FastAPI actuelle (MongoDB) — conservée pour fonctionner pendant la migration |
| `supabase/migrations/` | Schéma Supabase (1 table par collection, données en JSONB, RLS activé) |
| `scripts/import-mongo-export.mjs` | Import de l'export JSON MongoDB vers Supabase |
| `docs/` | Documentation métier complète (`README_COMPLET.md`, `modules/`) et audit (`AUDIT_ET_MODULES.md`) |

## Démarrer en local

```bash
npm install
npm run dev          # http://localhost:3000 — /api est redirigé vers http://localhost:8001
```

Backend actuel (nécessite MongoDB) :

```bash
cd backend && pip install -r requirements.txt && uvicorn server:app --port 8001
```

Variables : voir `.env.example` (frontend) et `backend/.env.example`.
`VITE_BACKEND_URL` vide = même domaine.

## Importer les données (Supabase)

1. Appliquer la migration `supabase/migrations/*.sql` sur le projet Supabase.
2. Vérifier le fichier sans rien écrire :
   `npm run import:data -- export_complet.json --dry-run`
3. Importer (clé **service_role**, jamais dans le navigateur) :
   `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npm run import:data -- export_complet.json`

L'import est relançable sans doublon. Les identifiants d'origine sont conservés, et les mots de passe
(bcrypt) aussi : les utilisateurs existants gardent leurs accès.

## Ce qui a changé par rapport à la version Emergent

- Passage de Create React App/craco à **Vite** ; pages chargées à la demande (bundle initial ÷7).
- Nouveau design : thème ICC, typographie Inter, barre latérale et menu mobile, nouvel accueil et nouvelle connexion, page 404.
- Correctifs : boucles infinies de requêtes (plusieurs centaines d'appels par seconde sur 5 pages et plus),
  liens de menu vers des pages inexistantes, plantage de « Vue Évangélisation », page blanche « Sélection département »,
  plantage du département Stars sans accès, erreurs 500 des statistiques de culte, jetons de connexion sans expiration,
  messages d'erreur de connexion en anglais, en-têtes de pages qui débordaient sur mobile.
- Suppression des scripts de suivi d'Emergent (PostHog, visual-edits) et des ressources hébergées chez Emergent.
