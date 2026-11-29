# Fonctionnalités de MOST VIBE

Ce document décrit les fonctionnalités réellement présentes dans le code du
dépôt. Pour chacune, il indique ce qu'elle fait, comment l'utiliser (page,
endpoint de l'API ou commande) et les fichiers principaux qui l'implémentent.

Retour au [README](../README.md) · Contrat HTTP détaillé : [API_CONTRACT.md](../API_CONTRACT.md)
· Rapport IA : [rapport IA/BILAN_MOST_VIBE.md](../rapport%20IA/BILAN_MOST_VIBE.md)

**Conventions**

- Toutes les routes de l'API commencent par `/api`.
- **JWT** : la route exige l'en-tête `Authorization: Bearer <token>`. Le compte
  doit exister et ne pas être suspendu.
- **JWT facultatif** : la route est accessible sans connexion pour les contenus
  publics.
- Chemins abrégés : `backend/` = `backend/src/`, `front/` = `frontend-starter/src/app/`.

## Sommaire

1. [Authentification et compte](#1-authentification-et-compte)
2. [Bibliothèque personnelle et fichiers](#2-bibliothèque-personnelle-et-fichiers)
3. [Publication, visibilité et partage des pistes](#3-publication-visibilité-et-partage-des-pistes)
4. [Découverte publique](#4-découverte-publique)
5. [Lecture : lecteur persistant et page Lecteur](#5-lecture--lecteur-persistant-et-page-lecteur)
6. [Studio de mixage](#6-studio-de-mixage)
7. [Brouillons de mixage (projets)](#7-brouillons-de-mixage-projets)
8. [Remix et crédits](#8-remix-et-crédits)
9. [Réactions, favoris, albums et playlists](#9-réactions-favoris-albums-et-playlists)
10. [Amis, blocages et activité](#10-amis-blocages-et-activité)
11. [Messagerie privée](#11-messagerie-privée)
12. [Notifications](#12-notifications)
13. [Signalement et administration](#13-signalement-et-administration)
14. [Interface générale](#14-interface-générale)
15. [Sécurité transversale](#15-sécurité-transversale)
16. [Outils, tests et déploiement](#16-outils-tests-et-déploiement)
17. [Points complétés et points à vérifier](#17-points-complétés-et-points-à-vérifier)

---

## 1. Authentification et compte

### Inscription

- **Ce qu'elle fait** : crée un compte (nom de 2 à 100 caractères, email valide,
  mot de passe de 8 à 128 caractères). Le mot de passe est haché avec bcrypt. Un
  email déjà utilisé renvoie `409`. La réponse contient un JWT valable 2 heures.
- **Utilisation** : page `/register`. Après l'inscription, l'utilisateur est
  redirigé vers `/profile`. API : `POST /api/auth/register` `{name,email,password}`.
- **Fichiers** : `backend/app.js`, `backend/models/User.js`,
  `front/components/register-page/`, `front/shared/services/auth.service.ts`.

### Connexion et déconnexion

- **Ce qu'elle fait** : vérifie les identifiants et renvoie un JWT. Un compte
  suspendu ne peut pas se connecter. Le jeton est stocké dans le `localStorage`
  (clé `gpc_token`). Après la connexion, l'utilisateur revient à la page demandée
  (paramètre `returnTo`, limité à une liste de routes internes), ou par défaut
  à `/explore`. Le bouton « Déconnexion » efface le jeton et ferme le lecteur.
- **Utilisation** : page `/login`. API : `POST /api/auth/login` `{email,password}`.
- **Fichiers** : `backend/app.js`, `front/components/login-page/`,
  `front/shared/services/auth.service.ts`, `front/components/app/`.

### Protection des routes côté client

- **Ce qu'elle fait** : la garde `authGuard` redirige vers `/login?returnTo=…`
  si aucun jeton n'est présent. L'intercepteur ajoute le JWT uniquement aux
  requêtes `/api/` de la même origine (pas à la connexion, à l'inscription ni à
  `/api/health`). Une réponse `401` déconnecte l'utilisateur.
- **Fichiers** : `front/shared/guards/auth.guard.ts`,
  `front/shared/interceptors/auth.interceptor.ts`, `front/routes.ts`.

### Profil

- **Ce qu'elle fait** : affiche le profil et permet de modifier le nom.
- **Utilisation** : page `/profile`. API : `GET /api/users/me`, `PUT /api/users/me` `{name}`.
- **Fichiers** : `backend/app.js`, `front/components/profile-page/`.
- **Accès** : lien « Mon profil » du menu, nom de l'utilisateur dans l'en-tête,
  ou redirection automatique après l'inscription. Les paramètres plus complets
  (bio, avatar, confidentialité) se modifient dans `/settings`.
- **Fichiers (navigation)** : `front/components/app/app.html`.

### Paramètres du compte

- **Ce qu'elle fait** : permet de modifier le nom, la bio, l'avatar (URL HTTPS),
  la visibilité du profil dans la recherche (`discoverable`) et l'activation des
  notifications. Les champs `role` et `suspended` ne sont jamais acceptés depuis
  le client.
- **Utilisation** : page `/settings`. API : `PATCH /api/settings`.
- **Fichiers** : `backend/social/routes.js`, `front/components/settings-page/`.

### Suppression du compte

- **Ce qu'elle fait** : après vérification du mot de passe, supprime le compte,
  ses fichiers sur disque, ses pistes, projets, collections, réactions,
  notifications, relations d'amitié, blocages et messages. Les anciens JWT sont
  ensuite refusés, car le compte n'existe plus.
- **Utilisation** : page `/settings`, section de suppression. API :
  `DELETE /api/account` `{password}`.
- **Fichiers** : `backend/social/routes.js`, `front/components/settings-page/`.

### Compte de démonstration

- **Ce qu'elle fait** : au démarrage du backend, crée `demo@example.com` /
  `Demo1234!` s'il n'existe pas. Ce compte n'est pas créé si
  `NODE_ENV=production` ou si `SEED_DEMO=false`.
- **Fichiers** : `backend/server.js`.

---

## 2. Bibliothèque personnelle et fichiers

### Import de fichiers

- **Ce qu'elle fait** : importe un fichier audio (MP3, WAV, OGG/Opus, M4A, WebM),
  vidéo (MP4, WebM) ou image (PNG, JPEG, WebP), de 25 Mo au maximum. Le serveur
  contrôle le type MIME, puis la signature binaire réelle du fichier
  (`file-type`), et extrait la durée des médias (`music-metadata`). Le fichier est
  enregistré sur disque sous un nom aléatoire, et la piste est privée par défaut.
  Le style choisi à l'import est envoyé au serveur. Le frontend affiche une barre
  de progression de l'envoi.
- **Utilisation** : page `/tracks` (« Ma bibliothèque »), formulaire d'import.
  API : `POST /api/tracks` (multipart : champ `audio`, `title`, et facultativement
  `style`, `tags`, `coverImageUrl`, `kind`, `parentId`/`parentIds`, `duration`).
- **Fichiers** : `backend/app.js` (Multer, contrôle de signature),
  `backend/social/routes.js` (`uploadMetadata`), `backend/models/Track.js`,
  `front/components/tracks-page/`, `front/shared/services/track.service.ts`.

### Liste, recherche, tri et filtre

- **Ce qu'elle fait** : liste paginée des pistes de l'utilisateur (5 par page par
  défaut, 20 au maximum). Le serveur recherche dans le titre, le style et les
  tags. Côté client, l'utilisateur peut aussi trier (date, titre, taille, nom du
  fichier) et filtrer par style.
- **Utilisation** : page `/tracks`. API : `GET /api/tracks?page=&limit=&q=`.
- **Fichiers** : `backend/app.js`, `front/components/tracks-page/`.

### Classement par style (local)

- **Ce qu'elle fait** : associe un style à une piste dans une liste déroulante.
  Cette association est enregistrée dans le `localStorage`, séparément pour
  chaque compte. Elle ne modifie pas le champ `style` côté serveur ; pour cela,
  il faut passer par les contrôles de publication.
- **Fichiers** : `front/shared/services/track-style.service.ts`, `front/components/tracks-page/`.

### Suppression d'une piste

- **Ce qu'elle fait** : supprime la métadonnée et le fichier sur disque. Seul le
  propriétaire peut le faire ; dans les autres cas, l'API renvoie `404`.
- **Utilisation** : bouton de suppression dans `/tracks`. API : `DELETE /api/tracks/:id`.
- **Fichiers** : `backend/app.js`, `front/components/tracks-page/`.

### Détail d'une piste

- **Ce qu'elle fait** : renvoie la fiche d'une piste (auteur, crédits) si
  l'utilisateur y a accès. La liste des destinataires (`sharedWith`) n'est
  visible que par le propriétaire.
- **Utilisation** : API `GET /api/tracks/:id/detail` (JWT facultatif). Le
  frontend l'utilise pour reprendre une action après la connexion.
- **Fichiers** : `backend/social/routes.js`, `backend/social/access.js` (`trackView`).

---

## 3. Publication, visibilité et partage des pistes

- **Ce qu'elle fait** : le propriétaire modifie le style, les tags (10 au
  maximum), la pochette (URL HTTPS), l'autorisation de remix et la visibilité :
  - `private` : le propriétaire seul (la liste des destinataires est vidée) ;
  - `friends` **sans case cochée** : tous les amis actifs et non bloqués ;
  - `friends` **avec des amis cochés** : uniquement ces amis ;
  - `public` : tout le monde, y compris sans connexion, et dans la recherche.

  Chaque destinataire sélectionné reçoit une notification de partage. Une
  première ouverture publique, ou à tous les amis, notifie les amis.
- **Utilisation** : bouton de publication sur chaque piste de `/tracks` et sur
  un mix enregistré dans le studio. API : `PATCH /api/tracks/:id`.
- **Règles d'accès** (`canRead`) : le propriétaire a toujours accès. Sinon, la
  piste ne doit pas être modérée et son propriétaire ne doit pas être suspendu
  ni bloqué ; elle doit être publique, ouverte à tous les amis, ou partagée avec
  l'utilisateur, à condition que l'amitié soit toujours active. Ces règles sont revérifiées à
  chaque accès.
- **Fichiers** : `backend/social/routes.js`, `backend/social/access.js`,
  `front/components/publish-controls/`.

---

## 4. Découverte publique

- **Ce qu'elle fait** : liste les contenus publics et non modérés, 20 par page,
  du plus récent au plus ancien. Recherche par titre, style, tags, nom de
  l'auteur et nom d'album public ; filtres par style et par type
  (`track`, `mix`, `remix`). Affiche aussi les albums publics. Accessible sans
  connexion. Un visiteur anonyme qui clique sur « J'aime », « Favori »,
  « Remix » ou « Signaler » est envoyé vers la connexion, puis l'action est
  reprise automatiquement.
- **Utilisation** : pages `/` (accueil) et `/explore`. API : `GET /api/discover?q=&style=&kind=&page=`,
  `GET /api/collections?public=true`.
- **Fichiers** : `backend/social/routes.js`, `front/components/discovery-page/`,
  `front/shared/services/community.service.ts`.

### Boucles de démonstration MOST VIBE

- **Ce qu'elle fait** : fournit 60 boucles WAV originales (6 styles × 10
  variantes : House, Hip-hop, Afrobeat, Amapiano, Reggae, Blues), synthétisées par
  un script Python. Elles peuvent être écoutées et chargées sur les platines du
  studio. Elles sont servies comme fichiers statiques, sans passer par l'API.
- **Fichiers** : `frontend-starter/public/audio/demos/`,
  `front/shared/models/demo-tracks.json`, `front/shared/services/demo-track.service.ts`,
  `front/components/demo-library/`, `frontend-starter/scripts/generate-demo-tracks.py`.

---

## 5. Lecture : lecteur persistant et page Lecteur

### Lecteur persistant

- **Ce qu'elle fait** : barre de lecture affichée en bas de toutes les pages,
  avec lecture/pause, position et durée. Elle affiche aussi les vidéos et les
  images. Le média est téléchargé en `Blob` à travers l'API, donc avec
  vérification des droits. La lecture se met en pause sur les pages `/studio` et
  `/player`.
- **Utilisation** : boutons de lecture des pages Explorer, Amis, Messages et
  Collections ; dans la Bibliothèque, pour les vidéos et les images. API : `GET /api/tracks/:id/audio` (JWT facultatif,
  en-tête `Cache-Control: private, no-store`).
- **Fichiers** : `front/components/persistent-player/`,
  `front/shared/services/music-player.service.ts`, `backend/social/routes.js`.

### Page Lecteur de travail

- **Ce qu'elle fait** : lecteur détaillé pour une piste de la bibliothèque.
  Il propose le volume, la sourdine, la vitesse de lecture, la lecture en boucle,
  le panoramique, une zone de lecture (début et fin), un visualiseur (modes
  barres, onde, cercle, miroir, ou Butterchurn avec choix du preset ; plein écran), le réglage
  et l'estimation du BPM, un métronome, une grille rythmique, l'alignement sur le
  battement, une boucle de N mesures, des marqueurs nommés et une automation
  simple du volume et du panoramique.
- **Utilisation** : bouton « Lecture » d'une piste dans `/tracks`, qui ouvre
  `/player/:id`. L'adresse `/player/:id` peut aussi être ouverte directement ou
  partagée : la piste est alors relue par l'API (`GET /api/tracks/:id/detail`,
  avec les droits du compte) ou retrouvée parmi les boucles de démonstration.
  Une piste inaccessible affiche un message. La page `/player` seule invite à
  choisir une piste.
- **Fichiers** : `front/components/player-page/`, `front/components/tracks-page/`
  (composant partagé avec `section="player"`), `front/shared/services/track.service.ts` (`resolve`).

---

## 6. Studio de mixage

- **Ce qu'elle fait** : studio à deux platines (A et B), avec :
  - chargement d'une piste de la bibliothèque (recherche, filtre par genre,
    pagination) ou d'une boucle de démonstration ;
  - lecture/pause, position, boucle et volume pour chaque platine ;
  - **scratch** à la souris ou au doigt (glisser vertical) et au clavier (← →) ;
  - réglage du BPM, détection automatique du BPM et **SYNC** vers l'autre platine ;
  - **Hot Cues** (points de repère à mémoriser et à rappeler) ;
  - **transposition** sans changement de tempo (AudioWorklet SoundTouch) ;
  - **égaliseur** à trois bandes (basses, médiums, aigus) ;
  - **crossfader** et volume maître ;
  - visualiseur en arrière-plan (Butterchurn, avec choix du preset).
- **Utilisation** : page `/studio`, bouton « Studio » d'une piste dans `/tracks`,
  ou adresse `/studio/:id`, qui charge directement la piste indiquée sur la
  platine A (avec les mêmes contrôles d'accès que `/player/:id`).
- **Fichiers** : `front/components/studio-page/`, `front/components/dj-deck/`,
  `front/shared/services/dj-audio.service.ts`, `front/shared/models/dj-deck.model.ts`.

### Micro et enregistrement du mix

- **Ce qu'elle fait** : le micro est activé uniquement par une action explicite,
  avec réglage du volume et sourdine. L'enregistrement de la sortie du studio
  utilise MediaRecorder (format WebM/Opus, OGG ou M4A selon le navigateur). Les
  enregistrements peuvent être téléchargés, ou importés dans la bibliothèque
  (type `mix`) puis publiés avec les contrôles de publication. Les pistes
  chargées pendant l'enregistrement sont transmises comme sources de remix.
- **Utilisation** : panneau d'enregistrement de `/studio`. API : `POST /api/tracks`
  (`kind=mix`, `parentIds`).
- **Fichiers** : `front/components/mix-capture/`,
  `front/shared/services/mix-capture.service.ts`.

---

## 7. Brouillons de mixage (projets)

### Sauvegarde et reprise des réglages du studio

- **Ce qu'elle fait** : enregistre un « snapshot » du studio (`studioVersion: 1`) :
  pistes et réglages des deux platines, volume maître, crossfader et styles. Ce
  snapshot n'enregistre ni JWT, ni flux micro, ni fichier audio. La restauration
  recharge les pistes à partir de leur ID, avec des valeurs bornées, sans démarrer
  la lecture, le micro ou l'enregistrement.
- **Mise à jour d'un brouillon** : après une sauvegarde ou la restauration d'un
  brouillon dont on est propriétaire, le bouton « Mettre à jour « nom » »
  remplace ses réglages. Le serveur archive alors la version précédente dans
  `versions`, et le message indique le numéro de la nouvelle version. Un
  brouillon partagé par un ami ne peut pas être mis à jour.
- **Utilisation** : panneau « Retrouver mon mix » de `/studio`, ou lien depuis
  `/projects` vers `/studio?project=<id>`. API : `POST /api/projects`,
  `GET /api/projects`, `PUT /api/projects/:id`.
- **Fichiers** : `front/components/mix-account/`, `front/shared/models/studio-snapshot.model.ts`,
  `front/shared/services/project.service.ts`, `backend/app.js`, `backend/models/MixProject.js`.

### Gestion des brouillons

- **Ce qu'elle fait** : permet de lister, créer (avec un nom seul), supprimer et
  partager un brouillon avec un ami, puis de révoquer ce partage. Les brouillons
  partagés sont en lecture seule pour le destinataire. Ils disparaissent si
  l'amitié est retirée, si l'un des comptes est bloqué ou si le propriétaire est
  suspendu. Chaque carte affiche le nombre de versions du brouillon.
- **Utilisation** : page `/projects` (« Mes brouillons »). API : `GET/POST /api/projects`,
  `PUT/DELETE /api/projects/:id`, `POST /api/projects/:id/share` `{userId}` ou `{email}`,
  `DELETE /api/projects/:id/share/:userId`.
- **Fichiers** : `front/components/projects-page/`, `backend/app.js`.

---

## 8. Remix et crédits

- **Ce qu'elle fait** : une piste importée avec `parentId` ou `parentIds` (10 au
  maximum) devient un `remix`. Pour chaque source, le serveur vérifie l'accès et
  l'autorisation de remix du créateur (`remixAllowed`), sauf si la source
  appartient à l'utilisateur. Il calcule ensuite la chaîne de crédits : les
  crédits des sources, puis leurs créateurs, sans doublon. Les champs `parentId`,
  `sourceIds` et `credits` sont immuables.
- **Utilisation** : bouton « Créer un remix » dans `/explore`, qui ouvre
  `/studio/:id` avec la piste sur la platine A. Un bandeau « Mode remix » rappelle
  la piste source et prévient si elle n'est plus sur les platines (elle ne serait
  alors pas créditée). Le mix enregistré dans le studio est ensuite importé avec
  les pistes présentes sur les platines pendant l'enregistrement comme sources.
- **Fichiers** : `backend/social/routes.js` (`uploadMetadata`), `backend/models/Track.js`,
  `front/components/discovery-page/`, `front/components/studio-page/`,
  `front/components/mix-capture/`.

---

## 9. Réactions, favoris, albums et playlists

### J'aime et favoris

- **Ce qu'elle fait** : ajoute ou retire un « J'aime » ou un favori sur une piste
  accessible. Chaque fiche de piste renvoyée par l'API contient `likes` (nombre
  total de « J'aime ») et `liked` (le compte connecté l'a-t-il aimée ?). Dans
  Explorer, le bouton affiche ce compteur (♡/♥) et un second clic retire le
  « J'aime ». La liste des favoris ne contient que les pistes encore autorisées.
- **Utilisation** : boutons dans `/explore` ; liste et retrait des favoris dans
  `/collections`. API : `POST /api/tracks/:id/reactions` `{kind:'like'|'favorite',enabled}`,
  `GET /api/favorites`.
- **Fichiers** : `backend/social/routes.js`, `backend/social/access.js` (`trackView`),
  `backend/models/Reaction.js`, `front/components/discovery-page/`,
  `front/components/collections-page/`.

### Albums et playlists

- **Ce qu'elle fait** : permet de créer des albums (privés ou publics) et des
  playlists (toujours privées), de les renommer, d'en changer la visibilité,
  d'y ajouter ou d'en retirer des pistes accessibles (200 au maximum), et de les
  supprimer. Supprimer une collection ne supprime pas les fichiers. Un album
  public n'affiche que les pistes que le visiteur a le droit de lire.
- **Utilisation** : page `/collections`. API : `GET /api/collections[?public=true]`,
  `POST /api/collections`, `PUT /api/collections/:id`, `DELETE /api/collections/:id`.
- **Fichiers** : `backend/social/routes.js`, `backend/models/Collection.js`,
  `front/components/collections-page/`.

---

## 10. Amis, blocages et activité

- **Recherche de profils** : recherche par nom (au moins 2 caractères). Les
  résultats excluent les comptes suspendus, non découvrables ou bloqués, et
  n'affichent jamais l'email. API : `GET /api/profiles?q=`.
- **Invitations** : envoyer une invitation, l'accepter ou la refuser, retirer un
  ami. Retirer un ami supprime aussi les partages privés entre les deux comptes.
  API : `GET/POST /api/friends`, `PATCH /api/friends/:id` `{accept}`, `DELETE /api/friends/:id`.
- **Blocage** : supprime la relation d'amitié et les partages privés dans les
  deux sens, et empêche les invitations, les messages et l'accès aux contenus du
  compte bloqué. Le déblocage ne recrée aucune relation. API : `GET/POST /api/blocks`,
  `DELETE /api/blocks/:id`. Le blocage se fait depuis `/friends` ; la liste des
  comptes bloqués et le déblocage se trouvent dans `/settings`.
- **Activité des amis** : affiche les pistes publiques, ouvertes à tous les amis
  ou partagées avec l'utilisateur, ainsi que les albums publics des amis. API : `GET /api/activity`.
- **Utilisation** : page `/friends`.
- **Fichiers** : `backend/social/routes.js`, `backend/social/access.js`,
  `backend/models/Friendship.js`, `backend/models/Block.js`, `front/components/friends-page/`.

---

## 11. Messagerie privée

- **Ce qu'elle fait** : conversation entre amis non bloqués (100 derniers
  messages, texte de 2 000 caractères au maximum). On peut joindre une piste de sa
  propre bibliothèque, choisie dans une liste avec recherche et pagination.
  L'envoi ajoute le destinataire au partage de cette piste, sans la rendre
  publique. Si l'accès à la piste n'est plus autorisé, le message indique
  « Partage interrompu ». À l'ouverture d'une conversation, les messages reçus sont
  marqués comme lus. La conversation est rafraîchie toutes les 15 secondes.
- **Utilisation** : page `/messages`, ou `/messages?with=<id>` depuis la page
  Amis. API : `GET /api/messages/:userId`, `POST /api/messages/:userId` `{text?,trackId?}`.
- **Fichiers** : `backend/social/routes.js`, `backend/models/Message.js`,
  `front/components/messages-page/`.

---

## 12. Notifications

- **Ce qu'elle fait** : crée des notifications pour les invitations, les
  invitations acceptées, les messages, les partages et les publications d'amis,
  sauf si le destinataire les a désactivées. Le menu affiche des pastilles avec
  le nombre de messages non lus et de notifications non lues, rafraîchies toutes
  les 30 secondes. Toutes les notifications peuvent être marquées comme lues.
- **Utilisation** : badges du menu ; liste dans `/settings`. API :
  `GET /api/notifications`, `POST /api/notifications/read`.
- **Fichiers** : `backend/social/routes.js` (`notice`), `backend/models/Notification.js`,
  `front/components/app/`, `front/components/settings-page/`.
- **Limite** : il n'y a ni temps réel, ni email, ni notification push.

---

## 13. Signalement et administration

### Signalement

- **Ce qu'elle fait** : un utilisateur connecté signale une piste à laquelle il
  a accès, avec un motif (1 000 caractères au maximum).
- **Utilisation** : bouton « Signaler » dans `/explore`. API : `POST /api/reports` `{trackId,reason}`.
- **Fichiers** : `backend/social/routes.js`, `backend/models/Report.js`.

### Administration

- **Ce qu'elle fait** : réservée au rôle `admin`, lu en base de données. La page
  liste les utilisateurs (100 au maximum), les signalements ouverts et les pistes
  publiques. L'administrateur peut suspendre ou réactiver un compte (mais pas le
  sien), résoudre un signalement, et masquer ou rétablir une piste publique
  (modération). Un compte suspendu ne peut plus se connecter, ses jetons sont
  refusés et ses contenus deviennent inaccessibles aux autres. L'administrateur
  n'a aucun accès aux fichiers privés ni aux conversations.
- **Utilisation** : page `/admin`. Le lien n'apparaît dans le menu que pour un
  administrateur. API : `GET /api/admin`, `PATCH /api/admin/users/:id` `{suspended}`,
  `PATCH /api/admin/reports/:id`, `PATCH /api/admin/tracks/:id` `{moderated}`.
- **Premier administrateur** : `cd backend && node --env-file=.env scripts/set-admin.js <email>`.
- **Fichiers** : `backend/social/routes.js` (`requireAdmin`), `backend/scripts/set-admin.js`,
  `front/components/admin-page/`.

---

## 14. Interface générale

- **Ce qu'elle fait** : identité visuelle MOST VIBE (logo, palette azur et
  violet), navigation latérale adaptable, thème clair par défaut et thème sombre
  (bouton ☾/☀, choix mémorisé dans le `localStorage`). Le menu affiche des
  pastilles de non-lus. Toute route inconnue redirige vers l'accueil.
- **Fichiers** : `front/components/app/`, `frontend-starter/src/styles.css`,
  `frontend-starter/public/brand/most-vibe.png`, `front/routes.ts`.

---

## 15. Sécurité transversale

| Mesure | Où |
|---|---|
| Hachage bcrypt, `passwordHash` jamais renvoyé | `backend/models/User.js` |
| JWT HS256 de 2 h, compte non suspendu revérifié à chaque requête | `backend/app.js` (`auth`) |
| Secret JWT d'au moins 32 caractères exigé en production | `backend/app.js` |
| En-têtes `helmet`, `x-powered-by` désactivé | `backend/app.js` |
| CORS limité à `CORS_ORIGINS` | `backend/app.js` |
| Limitation de débit : 300 req/min sur `/api`, 50 req/15 min sur `/api/auth` | `backend/app.js` |
| Corps JSON limité à 256 Ko ; erreurs JSON génériques, sans données sensibles | `backend/app.js` |
| Validation des ObjectId, échappement des expressions régulières de recherche | `backend/social/access.js` |
| Fichiers : liste blanche MIME, signature binaire, 25 Mo, nom aléatoire, chemin jamais exposé | `backend/app.js`, `backend/social/routes.js` |
| Contrôle d'accès centralisé (`canRead`, `friends`, `blocked`) | `backend/social/access.js` |
| JWT envoyé seulement aux appels `/api/` de la même origine | `front/shared/interceptors/auth.interceptor.ts` |

Voir aussi [SECURITE_MIXAGE.md](../SECURITE_MIXAGE.md) et [API_CONTRACT.md](../API_CONTRACT.md).

---

## 16. Outils, tests et déploiement

| Élément | Commande / fichier |
|---|---|
| Santé de l'API | `GET /api/health` → `{"status":"ok"}` |
| Tests backend (base MongoDB éphémère) | `cd backend && npm test` — `backend/test/api.test.js`, `backend/test/social.test.js` |
| Tests frontend (Vitest) | `cd frontend-starter && npm test` — fichiers `*.spec.ts` |
| Build frontend | `cd frontend-starter && npm run build` → `dist/gpc/browser/` |
| Génération des boucles de démonstration | `cd frontend-starter && python3 scripts/generate-demo-tracks.py` |
| Attribution du rôle administrateur | `cd backend && node --env-file=.env scripts/set-admin.js <email>` |
| Conteneurs (préparation) | `deployment/compose.yml`, `deployment/nginx.conf`, `backend/Dockerfile`, `frontend-starter/Dockerfile` |

Le guide de mise en ligne est dans [deployment/README.md](../deployment/README.md).
Le site n'est pas publié.

---

## 17. Points complétés et points à vérifier

### Points auparavant incomplets, désormais en place

| Point | Ce qui a été fait | Fichiers |
|---|---|---|
| Route `/api/tracks/:id/audio` en double | La variante inaccessible de `app.js` a été retirée ; seule celle du routeur social (avec `canRead`) répond. | `backend/app.js`, `backend/social/routes.js` |
| `/player/:id` et `/studio/:id` ignoraient l'ID | L'ID de l'URL est lu ; la piste est retrouvée par l'API ou parmi les démos (fonction `TrackService.resolve`). | `front/components/tracks-page/`, `front/components/studio-page/`, `front/shared/services/track.service.ts` |
| Clé `most_vibe_remix_source` jamais lue | Le studio la lit, l'efface et affiche le bandeau « Mode remix ». | `front/components/studio-page/` |
| Versions des brouillons jamais alimentées | Bouton « Mettre à jour » (`PUT /api/projects/:id`) et nombre de versions affiché. | `front/components/mix-account/`, `front/components/projects-page/`, `front/shared/services/project.service.ts` |
| Visibilité `friends` sans destinataire inutile | Elle ouvre désormais la piste à tous les amis actifs ; l'activité des amis l'inclut. | `backend/social/access.js`, `backend/social/routes.js`, `front/components/publish-controls/` |
| Aucun compteur de « J'aime » | `likes` et `liked` dans chaque fiche ; compteur et bascule dans Explorer. | `backend/social/access.js`, `front/components/discovery-page/` |
| Page `/profile` absente du menu | Lien « Mon profil » dans le menu et nom cliquable dans l'en-tête. | `front/components/app/` |
| Dépendance `mongodb` inutilisée à la racine | `package.json` et `package-lock.json` racine supprimés. | racine du dépôt |

Ces changements sont couverts par les tests automatisés : un test backend
(visibilité `friends` et compteur de « J'aime ») et deux tests frontend
(`TrackService.resolve` et mise à jour d'un brouillon).

### Points à vérifier manuellement

- Rendu des nouveaux éléments (compteur de « J'aime », bandeau « Mode remix »,
  bouton « Mettre à jour », lien « Mon profil ») sur ordinateur et sur mobile.
- Ouverture directe d'un lien `/player/:id` ou `/studio/:id` partagé avec un
  autre compte (ami, non-ami, visiteur anonyme redirigé vers la connexion).
- Le contrat HTTP correspondant est décrit dans [API_CONTRACT.md](../API_CONTRACT.md),
  section « Visibilité « tous mes amis » et compteur de « J'aime » ».
