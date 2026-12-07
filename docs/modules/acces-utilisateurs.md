# Gestion des accès & utilisateurs

## Fonctionnement et logique métier

- Connexion par nom d'utilisateur + mot de passe (JWT). Choix du département / compte / ville après connexion.
- Création, modification, suppression, blocage / déblocage d'utilisateurs, réinitialisation de mot de passe (super admin).
- Chaque utilisateur : rôle, ville, mois assignés (bergers), secteur / FI assignés, permissions et permissions de dashboard.
- Export Excel des identifiants (super admin).

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| LoginPage | /login | frontend/src/pages/LoginPage.jsx |
| GestionAccesPage | /gestion-acces | frontend/src/pages/GestionAccesPage.jsx |
| SelectDepartmentPage | /select-department | frontend/src/pages/SelectDepartmentPage.jsx |
| SelectAccountPage | /select-account | frontend/src/pages/SelectAccountPage.jsx |
| SelectVillePage | /select-ville | frontend/src/pages/SelectVillePage.jsx |
| SelectVilleBergersPage | (composant interne) | frontend/src/pages/SelectVilleBergersPage.jsx |

## API (backend)


### backend/routers/auth.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/auth/login` | login |  |
| POST | `/api/auth/register` | register_visitor | Public registration form for new visitors |
| POST | `/api/users` | create_user | Create a new user - Super Admin can create any role, others can create referents only |
| POST | `/api/users/referent` | create_referent | Legacy endpoint for creating referents - redirects to /users |
| GET | `/api/users/referents` | get_referents |  |
| PUT | `/api/users/{user_id}` | update_user | Update user information |
| DELETE | `/api/users/{user_id}` | delete_user | Delete a user (Admin only) |
| PUT | `/api/users/{user_id}/block` | block_user | Block a user (Super Admin only) |
| PUT | `/api/users/{user_id}/unblock` | unblock_user | Unblock a user (Super Admin only) |
| PUT | `/api/users/{user_id}/reset-password` | reset_user_password | Reset user password (Super Admin only) |

## Collections MongoDB

- `users`
