# Participants du projet

- **NOUBESSI TAKOUGA Ingride Serena**
- **TCHOUTA Guy Wilfried**

Chacun des deux participants a pris en charge une partie distincte du projet,
mais le travail a été mené ensemble, en collaboration. Le dépôt ne permet pas
d'établir une répartition précise : l'historique Git est enregistré sous un seul
compte et le code n'est pas séparé par auteur.

---
lien vers la demostration video : https://drive.google.com/file/d/1Mw9ZvW2aHajhKt0aKKbijtrsRxd3NDHD/view?usp=sharing

# MOST VIBE

## Présentation du projet

**MOST VIBE** est une application web de réseau social musical. Elle est née du
projet pédagogique *Guitar Practice Cloud* (TP1 à TP3 du cours Angular, M1 MIAGE)
et a été transformée en un espace pour **créer, écouter, mixer et partager de la
musique** entre amis.

Elle s'adresse à des musiciens amateurs et à des personnes qui aiment mixer.
Un visiteur anonyme peut explorer et écouter les contenus publics. Une fois
inscrit, l'utilisateur importe ses propres fichiers (audio, vidéo ou image) dans
une bibliothèque privée. Il les mixe dans un studio à deux platines, enregistre
son mix et choisit ensuite qui peut l'écouter : lui seul, des amis choisis ou
tout le monde.

L'application suit une architecture client-serveur classique :

- un **frontend Angular**, qui fournit l'interface, le lecteur persistant et le
  studio audio (Web Audio API) ;
- un **backend Node.js / Express**, qui expose une API REST sous `/api`,
  authentifie les utilisateurs par JWT et vérifie les droits d'accès à chaque
  requête ;
- une base **MongoDB** (via Mongoose), qui stocke les comptes et les métadonnées.
  Les fichiers importés restent sur le disque du serveur, dans `data/uploads`.

La description complète des fonctionnalités se trouve dans
[docs/FONCTIONNALITES.md](docs/FONCTIONNALITES.md).

## Technologies utilisées

| Domaine | Technologies (versions déclarées dans les `package.json`) |
|---|---|
| Langages | TypeScript `~6.0.0` (frontend), JavaScript ES modules (backend), HTML, CSS, Python 3 (script de génération des boucles de démonstration) |
| Frontend | Angular `22.2.2` (core, router, forms, platform-browser), Angular CLI / build `22.2.7`, Angular Material et CDK `^22.2.1`, RxJS `~7.8.0` |
| Audio et visualisation | Web Audio API, MediaRecorder, `@soundtouchjs/audio-worklet` `^2.1.1` (tempo et transposition), `butterchurn` `^2.6.7` et `butterchurn-presets` `^2.4.7` (visualiseur) |
| Backend | Node.js, Express `^5.1.0`, Mongoose `^9.0.0`, jsonwebtoken `^9.0.2`, bcryptjs `^3.0.2`, Multer `^2.0.2`, file-type `^22.1.1`, music-metadata `^12.2.0` |
| Sécurité HTTP | helmet `^8.3.0`, cors `^2.8.5`, express-rate-limit `^8.7.1` |
| Base de données | MongoDB (MongoDB Atlas dans la configuration fournie) |
| Tests | Vitest `^4.0.8` et jsdom `^30.1.1` (frontend) ; `node:test` et mongodb-memory-server `^11.3.0` (backend) |
| Déploiement (préparé) | Docker (`node:24-alpine`, `nginx:alpine`), Docker Compose, Nginx comme proxy inverse |

## Prérequis et installation

À installer avant de commencer :

- **Node.js 22 ou plus récent** et npm. Le script `npm start` du backend utilise
  l'option `--env-file`, disponible à partir de Node.js 20.6. Les images Docker
  utilisent Node.js 24.
- Une base **MongoDB** accessible : un cluster MongoDB Atlas (voir
  [ATLAS_SETUP.md](ATLAS_SETUP.md)) ou un serveur MongoDB local.
- **Git** et un navigateur récent (le studio utilise Web Audio, AudioWorklet et
  MediaRecorder).
- Facultatif : **Docker** avec Docker Compose, pour la configuration de
  déploiement ; **Python 3**, seulement pour régénérer les boucles de démonstration.

Installation des dépendances (les deux projets possèdent un `package-lock.json`) :

```bash
cd backend
npm ci            # ou npm install

cd ../frontend-starter
npm ci            # ou npm install
```

## Lancement du projet

### 1. Configurer le backend

```bash
cd backend
cp .env.example .env
```

Variables lues par le backend :

| Variable | Obligatoire | Rôle |
|---|---|---|
| `MONGODB_URI` | oui | URI de connexion MongoDB. Le serveur refuse de démarrer sans elle. |
| `JWT_SECRET` | en production | Secret de signature des JWT. En production, au moins 32 caractères sont exigés ; en développement, une valeur par défaut est utilisée. |
| `PORT` | non | Port de l'API (`3000` par défaut). |
| `CORS_ORIGINS` | non | Origines autorisées, séparées par des virgules (par défaut `http://localhost:4200,http://localhost:4201`). |
| `NODE_ENV` | non | `production` active les contrôles stricts et désactive le compte de démonstration. |
| `SEED_DEMO` | non | `false` désactive la création du compte de démonstration. |

Ne publiez jamais le fichier `.env` et ne copiez aucun secret dans le code Angular.

### 2. Démarrer le backend (terminal 1)

```bash
cd backend
npm start
```

L'API écoute sur `http://localhost:3000`. Pour vérifier qu'elle répond :
`http://localhost:3000/api/health` renvoie `{"status":"ok"}`.

Hors production, au premier démarrage, un compte de démonstration est créé :
`demo@example.com` / `Demo1234!`.

> Lancez le backend depuis le dossier `backend/`. Le dossier des fichiers
> importés (`data/uploads`) est résolu par rapport au dossier courant.

### 3. Démarrer le frontend (terminal 2)

```bash
cd frontend-starter
npm start
```

Ouvrez ensuite `http://localhost:4200`. Le serveur de développement Angular
redirige les appels `/api` vers `http://localhost:3000` grâce à
`proxy.conf.json`.

### Variante : conteneurs Docker (préparation au déploiement)

```bash
cd deployment
export MONGODB_URI="..." JWT_SECRET="..." CORS_ORIGINS="https://votre-domaine"
docker compose -f compose.yml up -d --build
```

Le frontend, servi par Nginx, est alors exposé sur `http://127.0.0.1:8080`, et
Nginx relaie `/api/` vers le backend. Le site n'est pas publié : cette
configuration est une préparation. Voir [deployment/README.md](deployment/README.md).

## Commandes utiles

| Commande | Dossier | Effet |
|---|---|---|
| `npm test` | `backend/` | Tests de l'API (`node --test`). Ils utilisent une base MongoDB éphémère (mongodb-memory-server), jamais celle du `.env`. Le premier lancement télécharge un binaire MongoDB. |
| `npm run start:local` | `backend/` | Démarre l'API sans lire `.env` (les variables doivent déjà être définies dans l'environnement). |
| `node --env-file=.env scripts/set-admin.js <email>` | `backend/` | Donne le rôle administrateur à un compte existant. |
| `npm test` | `frontend-starter/` | Tests unitaires Angular (Vitest, sans mode surveillance). |
| `npm run build` | `frontend-starter/` | Build de production dans `dist/gpc/browser/`. |
| `python3 scripts/generate-demo-tracks.py` | `frontend-starter/` | Régénère les 60 boucles de démonstration et leur catalogue. |

Il n'existe pas de script de *seed* pour la base de données. Seul le compte de
démonstration est créé automatiquement au démarrage du backend (hors production).

## Structure du projet

```text
.
├── backend/                 API Node.js / Express
│   ├── src/app.js           application Express : authentification, pistes, projets, erreurs
│   ├── src/server.js        connexion MongoDB, compte de démonstration, ouverture du port
│   ├── src/social/          routes sociales (découverte, amis, messages, collections, admin) et règles d'accès
│   ├── src/models/          schémas Mongoose (User, Track, MixProject, Friendship, Message…)
│   ├── scripts/set-admin.js outil opérateur : attribution du rôle administrateur
│   └── test/                tests de l'API
├── frontend-starter/        application Angular
│   ├── src/app/components/  pages et composants (explorer, bibliothèque, studio, amis…)
│   ├── src/app/shared/      services HTTP et audio, modèles, garde et intercepteur
│   ├── public/              logo et 60 boucles audio de démonstration
│   └── scripts/             génération des boucles de démonstration (Python)
├── deployment/              Docker Compose, configuration Nginx et guide de mise en ligne
├── docs/                    documentation détaillée des fonctionnalités
├── rapport IA/              bilan de l'usage de l'IA
├── preuves/, capture_de_test/  captures d'écran de vérification
└── *.md                     sujets des TP, contrat d'API, notes de sécurité, rapport IA détaillé
```

## Documentation détaillée

- **Fonctionnalités** : la description complète de toutes les fonctionnalités
  (pages, endpoints de l'API, fichiers concernés) se trouve dans
  **[docs/FONCTIONNALITES.md](docs/FONCTIONNALITES.md)**.
- **Rapport IA** : le bilan de l'usage de l'IA se trouve dans
  **[rapport IA/BILAN_MOST_VIBE.md](rapport%20IA/BILAN_MOST_VIBE.md)**. Le
  journal détaillé, mission par mission, est dans
  [RAPPORT_IA_MODELE.md](RAPPORT_IA_MODELE.md).
- **Backlog** : suivi des fonctionnalités par jalon dans
  [docs/BACKLOG.md](docs/BACKLOG.md) (également publié sous forme d'issues GitHub).
- Autres documents :
  - [API_CONTRACT.md](API_CONTRACT.md) : contrat HTTP de l'API ;
  - [MOST_VIBE.md](MOST_VIBE.md) : bilan de la transformation en réseau social musical ;
  - [SECURITE_MIXAGE.md](SECURITE_MIXAGE.md) : contrôle de sécurité ciblé ;
  - [deployment/README.md](deployment/README.md) : préparation de la mise en ligne ;
  - [SUJET_ETUDIANT_TP1.md](SUJET_ETUDIANT_TP1.md), [SUJET_ETUDIANT_TP2.md](SUJET_ETUDIANT_TP2.md), [SUJET_ETUDIANT_TP3.md](SUJET_ETUDIANT_TP3.md) : sujets des TP ;
  - [CONSEILS_POUR_UTIISER_ASSISTANT_AI.md](CONSEILS_POUR_UTIISER_ASSISTANT_AI.md) : conseils pour utiliser un assistant IA.
