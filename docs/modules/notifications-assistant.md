# Notifications & assistante Audrey

## Fonctionnement et logique métier

- Notifications internes (lues / non lues) et notifications push Firebase programmées par le super admin, ciblées par rôle / module.
- Assistante virtuelle **Audrey** (chatbot) qui connaît les modules de l'application, avec session de conversation.

## Pages (frontend)

| Page | Route(s) | Fichier |
|---|---|---|
| NotificationsPage | /notifications | frontend/src/pages/NotificationsPage.jsx |

## API (backend)


### backend/routers/notifications.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| GET | `/api/notifications` | get_notifications | Get notifications for current user |
| PUT | `/api/notifications/{notification_id}/read` | mark_notification_read | Mark notification as read |
| POST | `/api/notifications/generate` | generate_notifications | Generate automated notifications (Admin/Supervisor only) |
| POST | `/api/notifications/register-token` | register_fcm_token | Enregistrer le token FCM d'un utilisateur |
| POST | `/api/notifications/create` | create_notification | Créer une notification (superadmin seulement) |
| POST | `/api/notifications/{notification_id}/send` | send_notification | Envoyer une notification maintenant |
| GET | `/api/notifications` | get_notifications | Récupérer l'historique des notifications (superadmin uniquement) |
| GET | `/api/notifications/my-notifications` | get_my_notifications | Récupérer les notifications d'un utilisateur |
| DELETE | `/api/notifications/{notification_id}` | delete_notification | Supprimer une notification |

### backend/routers/chatbot.py

| Méthode | Route | Fonction | Description |
|---|---|---|---|
| POST | `/api/chatbot/message` | chatbot_message | Endpoint pour le chatbot IA - public |

## Collections MongoDB

- `notifications`
- `fcm_tokens`
