# MyChurchApp v2 — ICC BFC-Italie

Refonte de l'application de gestion d'église d'**Impact Centre Chrétien Bourgogne-Franche-Comté & Italie**
(accueil des nouveaux, promotions / bergeries, discipolat, Familles d'Impact, évangélisation, MPI,
Ministère des Stars, statistiques et tableau de bord).

Les modules **MyEventChurch** (événements, RSVP, projets) et **EJP** ont été retirés.
Les décisions de simplification sont détaillées dans `docs/AUDIT_ET_MODULES.md` (section 0).

## Structure

| Dossier | Contenu |
|---|---|
| `src/` | Application React 19 (Vite, Tailwind, shadcn/ui, recharts) |
| `src/lib/dashboard/` | Calculs du tableau de bord (fonctions pures, réutilisables avec Supabase) |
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

## Base de données : Supabase

Le serveur FastAPI (dossier `backend/`) est publié sur Vercel par `api/index.py` et stocke ses données dans Supabase.
Chaque collection de l'ancienne base MongoDB est une table (`id`, `ville`, document complet en `data` JSONB).
La couche `backend/utils/docstore.py` garde l'API de Motor : les routeurs n'ont pas changé.

Mise en place (une seule fois) :

1. Supabase → SQL Editor : exécuter `supabase/migrations/20261208000000_fonctions_application.sql`.
2. Vercel → Settings → Environment Variables : `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (clé secrète du projet),
   `SECRET_KEY`, `GATE_EMAIL`, `GATE_PASSWORD`, `GATE_SECRET`.

Sans `SUPABASE_URL`, le serveur utilise encore MongoDB (`MONGO_URL`) pour le développement local.

## Importer les données

1. Vérifier le fichier sans rien écrire :
   `npm run import:data -- export_complet.json --dry-run`
2. Importer (clé secrète, jamais dans le navigateur) :
   `SUPABASE_URL=… SUPABASE_SECRET_KEY=… npm run import:data -- export_complet.json`

L'import est relançable sans doublon. Les identifiants d'origine sont conservés, et les mots de passe
(bcrypt) aussi : les utilisateurs existants gardent leurs accès.

## Ce qui a changé par rapport à la version Emergent

- Passage de Create React App/craco à **Vite** ; pages chargées à la demande (bundle initial ÷7).
- Nouveau design : thème ICC, typographie Inter, barre latérale et menu mobile, nouvel accueil et nouvelle connexion, page 404.
- Correctifs : boucles infinies de requêtes (plusieurs centaines d'appels par seconde sur 5 pages et plus),
  liens de menu vers des pages inexistantes, plantage de « Vue Évangélisation », page blanche « Sélection département »,
  plantage du département Stars sans accès, erreurs 500 des statistiques de culte, jetons de connexion sans expiration,
  messages d'erreur de connexion en anglais, en-têtes de pages qui débordaient sur mobile.
- Nouveau **tableau de bord** unique (Pasteur, Super Admin, Bergers d'église) avec un onglet d'analyse par module.
- **Promotions** présentées comme le Discipolat (niveaux, statut manuel, KPI mensuels) ; accueil simplifié.
- Suppression des scripts de suivi d'Emergent (PostHog, visual-edits) et des ressources hébergées chez Emergent.
