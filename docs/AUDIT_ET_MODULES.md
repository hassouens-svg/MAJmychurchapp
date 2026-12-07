# Audit MyChurchApp — décembre 2026

But : décider **quoi garder, quoi fusionner, quoi supprimer**, sans perdre les utilisateurs actuels.
Règle de base : **aucune donnée n'est supprimée**. Retirer un bouton ou une page ne touche pas à la base,
et tout reste dans l'export JSON.

Légende des recommandations :
- **SUPPRIMER** : inutile ou dangereux, aucun impact pour les utilisateurs.
- **CACHER** : outil ponctuel, à ranger dans une page « Outils avancés » réservée au Super Admin.
- **FUSIONNER** : doublon, on garde une seule version.
- **À TRANCHER** : dépend de l'usage réel, c'est à toi de décider.

---

## 0. Décisions appliquées (7 décembre 2026)

| Module | Décision | Ce qui a été fait |
|---|---|---|
| Accueil & nouveaux | On garde le formulaire d'accueil et la saisie des statistiques de culte | Pages supprimées : présences dimanche/jeudi, vue tableau/fidélisation, formations (PCNC…), commentaires, arrêt du suivi, corbeille. Nouvelle liste des nouveaux arrivants (recherche, filtres, export PDF) et fiche simplifiée (infos + modification ; la date d'arrivée recalcule la promo). |
| Promotions | Une personne de promo s'affiche comme dans le Discipolat | Supprimé : tableaux de bord de bergerie et superviseur, présences, objectifs, reproduction, comptes rendus, présences des bergers, stratégies, accès publics par code. Nouveau : `/promotions/:ville` (12 promos, effectifs, niveaux), `/promotions/:ville/:mois` (membres, badge de niveau, statut manuel), `/promotions/personne/:id` (fiche + KPI mensuels). |
| Discipolat, FI, Évangélisation, MPI, Stars | Gardés tels quels | Dans le Discipolat, une promotion rattachée à une famille ouvre maintenant la vue Promotions. |
| EJP | Tout supprimer | Pages, lecteur audio, routeur `ejp.py`, case EJP du formulaire d'inscription. Les données existantes ne sont pas effacées. |
| Tableaux de bord | Refaits | Un seul `/tableau-de-bord` : vue d'ensemble + un onglet par module (Accueil & cultes, Promotions, Discipolat, FI, Évangélisation, Prière, Stars), filtres ville et période, comparaison des églises, tableau de données sous chaque graphique. Un Berger d'église connecté ne voit que sa ville. |
| Assistante Audrey | Supprimée | Bulle de discussion, routeur `chatbot.py` et dépendance `emergentintegrations` retirés. |
| Page des modules | Simplifiée | Cartes compactes, raccourcis (My Presents, inscription, trouver une FI) retirés de l'accueil (les pages existent toujours), logo carré sans cercle. Le texte du bandeau défilant est modifiable par le super administrateur (crayon à droite du bandeau ; stockage Vercel Blob). |
| Accès | Aucun nouvel accès ajouté | Gestion des permissions de dashboard supprimée ; les nouvelles pages Promotions et Tableau de bord sont ouvertes pour l'instant (à verrouiller lors de la définition des accès). |

Les anciennes adresses (`/dashboard-pasteur`, `/bergerie/...`, `/ejp`, `/visitors-table`…) redirigent vers les nouvelles pages.
`/dashboard` envoie chaque rôle vers sa page d'arrivée.

> ⚠️ Tant que les accès ne sont pas définis, le tableau de bord (chiffres agrégés, sans nom) et les pages Promotions
> (noms et téléphones des personnes, statut modifiable) sont consultables sans connexion, comme l'étaient déjà les
> pages publiques de bergerie. À verrouiller en priorité au moment de la mise en place des accès.

## 1. Problèmes urgents (sécurité) — à corriger quoi qu'on décide

| # | Problème | Risque | Correction proposée |
|---|---|---|---|
| S1 | `DELETE /api/visitors/public/{id}` **supprime définitivement** une personne sans aucune connexion | N'importe qui ayant l'adresse de l'API peut effacer des fiches | Passer en suppression logique (`deleted: true`) et exiger un code de bergerie |
| S2 | Pages publiques de bergerie (`/bergerie/...?ville=&month=`) : lecture et modification **sans code** | Données personnelles (téléphones, adresses) lisibles par quiconque a le lien | Code d'accès par bergerie, vérifié **côté serveur** (jeton de session de 12 h) |
| S3 | Évangélisation : `DELETE /api/evangelisation/record/{id}` public | Effacement des sorties sans compte | Code d'accès par ville |
| S4 | Code du planning Stars `icc0102` écrit en dur dans le code | Visible de tous | Code par ville, stocké en base et modifiable |
| S5 | Jetons de connexion valables à vie | Un téléphone perdu = accès permanent | ✅ **Corrigé** : expiration à 30 jours |
| S6 | Ancien dépôt `mychurchapp` : sauvegardes JSON avec mots de passe hachés + `admin/admin123` dans le README | Si le dépôt est public, risque réel | Rendre le dépôt privé, changer ces mots de passe |

---

## 2. Ce qu'on peut supprimer ou ranger (à cocher)

### Boutons et outils ponctuels (déjà utilisés une fois, plus utiles au quotidien)

| ✔ | Élément | Où | Rôle actuel | Recommandation |
|---|---|---|---|---|
| ☐ | Bouton « Migrer Présences Jeudi » | Dashboard Super Admin | Correction ponctuelle d'anciennes données (jeudi rangé en dimanche) | **SUPPRIMER** du dashboard (lancé une seule fois lors de l'import) |
| ☐ | Bouton « Gérer les Permissions Dashboard » + page `/gestion-permissions-dashboard` | Dashboard Super Admin | Choisir quels blocs du dashboard chaque rôle voit | **À TRANCHER** : si personne ne s'en sert, supprimer, les rôles suffisent |
| ☐ | Bouton « Explorer Base de Données » + page `/admin/database` | Dashboard Super Admin | Voir les collections MongoDB brutes | **CACHER** (Outils avancés). Avec Supabase, le tableau de bord Supabase le remplace |
| ☐ | Outil « Corriger » les promos (`fix-all`, `sync-visitors`, `fix-visitors`, `fix-visitors-assigned-month`) | Bergeries / admin | Recaler les personnes dans la promo de leur date de visite | **SUPPRIMER** : la règle est appliquée automatiquement à chaque enregistrement, et l'import la vérifie une fois |
| ☐ | Endpoints `/api/debug/*` | API | Débogage en production | **SUPPRIMER** (ils exposent des données) |
| ☐ | « Accès Bergeries/Promos » (`/admin/bergeries`) | Menu Super Admin / Pasteur | Entrer dans n'importe quelle bergerie | **FUSIONNER** dans le dashboard : clic sur une promo = ouvrir sa bergerie |
| ☐ | « Sélection de compte » / prise de contrôle d'un compte (`/select-account`) | Après connexion Super Admin | Se faire passer pour un berger | **À TRANCHER** : utile pour le support, mais à déplacer dans Gestion des accès (« Voir comme… ») plutôt qu'en écran obligatoire. Contient aussi des rôles qui n'existent pas (`resp_bergers`, `accueil_integration`) |
| ☐ | Export du code source / de la documentation | Gestion des données | Spécifique à Emergent | **SUPPRIMER** (le code est sur GitHub) |
| ☐ | Rôle `gestion_projet` | Gestion des accès | Ancien module événements | ✅ **Retiré** des choix (les comptes existants restent lisibles) |

### Pages en double ou mortes

| ✔ | Élément | Constat | Recommandation |
|---|---|---|---|
| ☐ | 7 pages « Public Bergerie » (`/bergerie/...`) **et** 7 pages connectées équivalentes (`/visitors`, `/visitors-table`, `/suivi-disciples`, `/reproduction`, `/marquer-presences`…) | Même interface codée deux fois (~5 000 lignes en double), avec des écarts de comportement | **FUSIONNER** : une seule page par fonction, qui marche avec un compte **ou** un code de bergerie |
| ☐ | `DashboardSuperAdminPage`, `DashboardPasteurPage` | Plus reliés à aucune adresse, remplacés par « Dashboard complet » | **SUPPRIMER** |
| ☐ | `/dashboard-superadmin`, `/dashboard-superadmin-complet`, `/dashboard-pasteur` | 3 adresses pour la même page | **FUSIONNER** sur `/tableau-de-bord` (les anciennes adresses redirigent, rien ne casse) |
| ☐ | `/bergeries` et `/bergeries-choix`, `/bergeries-select` et `/bergeries-dashboard` | Adresses en double | **FUSIONNER** (redirections conservées) |
| ☐ | Familles d'Impact : 2 générations de données (`membres_fi` / `presences_fi` **et** `fi_membres` / `fi_presences` / `fi_pilotes`) | Les totaux additionnent les deux, ce qui donne des risques de double comptage | **FUSIONNER** à l'import Supabase vers un seul modèle |
| ☐ | Évangélisation : `evangelisation` (ancien) **et** `evangelisation_v2` | Deux collections | **FUSIONNER** à l'import |
| ☐ | Ancienne page « Secteurs » (`/familles-impact/secteurs`) | Marquée « legacy » dans le code | **À TRANCHER** : garder si les secteurs servent encore |

### Champs et fonctions métier à confirmer

| ✔ | Élément | Question |
|---|---|---|
| ☐ | Formation **« Au Cœur de la Bible »** | Toujours enseignée ? Sinon on masque la case (les données restent) |
| ☐ | Formation **« STAR »** (case sur la fiche) | Doublon avec le Ministère des Stars ? On pourrait la déduire automatiquement (« est inscrit comme Star ») |
| ☐ | Formation **PCNC** + page `/pcnc` | Garder ? La page PCNC actuelle est très légère |
| ☐ | **Présences du jeudi** | Toujours suivies, ou seulement le dimanche ? |
| ☐ | **KPI discipolat mensuels** + **statut manuel** + **statut disciple oui/non/en cours** | 3 notions qui se recoupent. Proposition : un seul « Niveau de discipolat » (Débutant / Intermédiaire / Confirmé), calculé, avec la possibilité de le forcer |
| ☐ | **Stratégies bergerie** (`/bergeries/strategies`) | Page de texte statique : utile ? |
| ☐ | **Introduction FI** (`/introduction-fi`) | Page de présentation : garder ? (ses images sont hébergées chez Emergent et vont disparaître) |
| ☐ | **Notifications push Firebase** | Utilisées réellement ? Sinon on garde seulement les notifications internes |
| ☑ | **Assistante Audrey** (chatbot) | Supprimée (décembre 2026) |
| ☐ | **SMS Brevo** | Utilisé ? (clé payante) |
| ☐ | **My Presents** (badgeage QR des Stars) | Utilisé le dimanche ? |

---

## 3. Ergonomie : ce que je propose d'améliorer (sans perdre les habitués)

Principe : **les mêmes mots, les mêmes boutons au même endroit**, mais moins d'écrans et moins de clics.
Les anciennes adresses redirigent vers les nouvelles, donc les liens partagés sur WhatsApp continuent de marcher.

1. **Connexion en 1 étape au lieu de 3.** Aujourd'hui le Super Admin passe par Connexion, puis Choix du compte, puis Choix du département, puis Choix de la ville. Demain : connexion puis tableau de bord directement. La ville et le département se changent dans la barre du haut, et le choix est mémorisé.
2. **Un seul menu latéral pour tout le monde** (déjà en place), filtré par rôle. Plus de barres d'onglets différentes selon les pages.
3. **Une page d'accueil par rôle**, avec « ce que j'ai à faire aujourd'hui » :
   - Berger : marquer les présences de dimanche, les personnes sans nouvelles depuis 3 semaines, les anniversaires.
   - Pilote FI : saisir la réunion de la semaine.
   - Accueil : « + Nouvelle personne » en un clic, gros bouton sur mobile.
4. **Fiche personne unique** : informations, présences, formations, commentaires, discipolat, FI d'affectation, sur une seule page à onglets (aujourd'hui dispersés sur 4 pages).
5. **Saisie des présences pensée pour le téléphone** : une liste avec un interrupteur Présent / Absent par personne et un bouton « Tout présent ». Enregistrement automatique.
6. **Tableaux** : recherche, filtres et export (PDF / Excel / partage WhatsApp) au même endroit sur toutes les listes.
7. **Tableau de bord Pasteur / Super Admin** : une ligne de chiffres clés, puis un onglet par module (Accueil, Promotions, FI, Évangélisation, Prière, Stars) au lieu d'une page de 1 700 lignes.
8. **Accès publics par code** (bergeries, évangélisation, Stars) : un seul écran « Entrer le code », identique partout.

---

## 4. Les modules : contenu, logique métier et flux

### 4.1 Accueil & suivi des nouveaux

- **Rôle** : enregistrer chaque personne qui vient à l'église et suivre son intégration.
- **Qui** : Accueil (saisie), Bergers (suivi), Superviseur promos, Pasteur, Super Admin.
- **Flux** :
  1. La personne s'inscrit seule (`/register`, QR code à l'entrée) **ou** l'accueil ou un berger la saisit.
  2. Sa **promo** est calculée automatiquement à partir de sa **date de visite** (venue le 12 juillet = promo Juillet). Seuls les « anciens » ajoutés en masse prennent le mois du berger.
  3. Chaque dimanche (et jeudi), le berger marque sa présence.
  4. Le berger note des commentaires et coche les formations suivies (PCNC, Au Cœur de la Bible, STAR).
  5. Le niveau de discipolat est évalué chaque mois (KPI).
  6. Si la personne part : **arrêt du suivi** (avec motif). Elle sort alors des statistiques mais reste consultable.
  7. Suppression = **logique** (visible par le Super Admin dans « Supprimés », restaurable).
- **Faisable / améliorable** : relances automatiques (« absente depuis 3 dimanches »), doublons détectés à la saisie (même téléphone), photo depuis le téléphone, partage WhatsApp de la fiche.

### 4.2 Promotions / Bergeries mensuelles

- **Rôle** : 12 bergeries par ville (Janvier à Décembre). Une bergerie regroupe tous les arrivés de ce mois, toutes années confondues.
- **Qui** : Bergers (compte ou code public), Superviseur promos.
- **Flux** : choisir la ville, puis la bergerie, pour accéder au tableau de bord de la promo. Depuis ce tableau de bord : personnes, présences, suivi disciples, reproduction (objectifs et contacts évangélisés), **comptes rendus** de réunion, **présences des bergers** (présent, prière, commentaire).
- **Faisable** : fusion des pages publiques et connectées (voir section 2), code par bergerie, comptes rendus avec modèle prérempli.

### 4.3 Discipolat (Familles de disciple, présence au culte)

- **Hiérarchie** : Ville, puis **Famille de disciple** (nom + responsable), puis **Faiseurs de disciple**. Un faiseur peut être un **groupe de disciples** (avec ses membres) ou une **promotion** (ses membres sont les nouveaux du mois).
- **Flux** : créer les familles, y rattacher les groupes et les promos, puis chaque dimanche cocher les présents de chaque groupe face à un **objectif** de présence. Historique et export PDF par date ou par période.
- **Statuts** : Confirmé / Intermédiaire / Débutant / Non classé, calculés à partir des KPI mensuels.
- **Faisable** : unifier les trois notions de statut (voir section 2), graphique d'évolution par famille.

### 4.4 Familles d'Impact (FI)

- **Hiérarchie** : Ville, puis **Secteurs** (avec un responsable de secteur), puis **FI** (adresse, GPS, jour et heure), puis **Pilotes** et **Membres**.
- **Flux** :
  1. Recensement d'une nouvelle FI (formulaire public) ou création par le superviseur.
  2. Affectation des pilotes et des responsables de secteur.
  3. Un nouvel arrivant est orienté vers la FI la plus proche (carte « Trouver ma FI »).
  4. Chaque semaine, le pilote saisit la réunion : présents par membre ou nombre de présents.
  5. Les statistiques remontent par FI, par secteur, puis par ville.
- **À corriger** : deux générations de données à fusionner. L'« Affectation FI » d'un nouvel arrivant existe côté serveur mais n'a pas d'écran.

### 4.5 Évangélisation

- **Une sortie** = ville, date, type (église / bergerie / FI), groupe, nombre de gagneurs d'âmes, de personnes évangélisées et de nouvelles naissances, témoignages, contacts récoltés.
- **Flux** : saisie par lien public ou depuis l'espace de la ville. Dashboard avec totaux, évolution mensuelle, classement par groupe et taux de nouvelles naissances. Les contacts récoltés sont suivis jusqu'à « arrivé à l'église ».
- **Faisable** : relier automatiquement un contact évangélisé à la fiche du nouvel arrivant quand il vient.

### 4.6 MPI — Ministère de la prière

- Programmes de prière avec créneaux à remplir, **chaîne / tour de prière** par famille de disciple et par week-end.
- **Stats** : heures de Tour (objectif 6,25 h par semaine) et de Chaîne (objectif 24 h) saisies chaque semaine, agrégées par mois, avec le % de réalisation.
- **Faisable** : rappel automatique aux personnes inscrites sur un créneau.

### 4.7 Ministère des Stars (serviteurs)

- **Star** = serviteur rattaché à un ou plusieurs départements (MLA, Sono, Accueil, Régie, Sécurité, ou personnalisés).
- **Flux** : recensement public, puis planning sur 52 semaines par département (avec détection des conflits quand une même star est dans deux départements le même jour), agenda et présences de département, badgeage QR « My Presents », remontées anonymes lues par le pasteur. Pop-ups d'anniversaire.
- **Faisable** : la star voit son propre planning (« quand est-ce que je sers ? »), remplacements entre stars.

### 4.8 EJP — Église des Jeunes Prodiges

- Cultes audio en écoute, planning des exhortations (date, orateur, thème).
- **Attention** : les fichiers audio sont chez Emergent. Il faudra les récupérer avant la fermeture (export) pour les mettre dans Supabase Storage.

### 4.9 Statistiques de culte & Analytics

- L'accueil saisit, par culte et par dimanche : fidèles, adultes, enfants, stars.
- Analytics : âges, canaux d'arrivée, détail des promotions, présences du dimanche (NA / NC).

### 4.10 Tableaux de bord Pasteur / Super Admin & rapport « État des lieux »

- Vue multi-villes de tous les modules, filtres ville / mois / année.
- **Rapport PDF « État des lieux »** sur une période : personnes reçues, discipolat, prière, FI, évangélisation, stars.
- Accès « Bergers d'Église » : statistiques publiques d'une ville.

### 4.11 Gestion des accès

- Connexion par **nom d'utilisateur + mot de passe** (pas d'e-mail). Chaque compte a un rôle et une ville, plus selon le cas un mois (berger), un secteur ou une FI.
- Le Super Admin crée, bloque, réinitialise et exporte les comptes.
- **Migration** : les mots de passe actuels sont conservés tels quels, personne n'a à les changer.

### 4.12 Notifications

- Notifications internes (lues / non lues) et push Firebase programmées.

### 4.13 Administration des données

- Explorateur de collections, export JSON complet (par ville + brut), import, migrations.
- Avec Supabase : l'export devient un simple bouton « Télécharger mes données » et le tableau de bord Supabase sert d'explorateur.

---

## 5. Ce que je ne peux pas récupérer seul

- **Photos des visiteurs et audios EJP** : stockés chez Emergent. Il faut les télécharger tant que l'ancienne application tourne.
- **4 images de la page « Introduction FI »** : hébergées chez Emergent (accès bloqué depuis ici). Il faut me les envoyer.
- **Clés** : Firebase, Brevo, à recréer ou à transférer.
