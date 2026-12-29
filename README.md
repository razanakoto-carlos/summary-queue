# summary-queue

Résumer un texte avec une IA, en arrière-plan.

Vous collez un texte dans une page web. Le serveur répond tout de suite « bien reçu » (`202` + un `jobId`), un worker demande le résumé à l'IA, puis la page l'affiche toute seule via WebSocket, sans rechargement.

**Stack :** Node.js, TypeScript, Express, BullMQ, Redis, Socket.IO, API compatible OpenAI (OpenRouter, Gemini…), React, Vite, pnpm et Docker.

## Comment ça marche

```
web (React) ──► api (Express) ──► BullMQ + Redis ──► worker ──► IA (API compatible OpenAI)
     ▲                                                             │
     └────────────────── WebSocket : « ton résumé est prêt » ◄──────┘
```

| Programme | Rôle | Port |
|---|---|---|
| `web` | La page React (Vite) | 5173 |
| `api` | Reçoit le texte et prévient le navigateur | 3000 |
| `worker` | Appelle l'IA | — |
| `redis` | Conserve la file d'attente | 6379 |

L'API ne fait **jamais** le travail : elle dépose une commande dans la file et répond `202`. Le worker la traite à son rythme (1 job à la fois, 5 max par minute), avec 3 essais en cas d'erreur (attente exponentielle à partir de 5 s).

## Prérequis

- Node.js 24 et pnpm 12 (la version exacte est fixée par `packageManager` dans le `package.json` racine ; activez-la avec `corepack enable`)
- Docker (pour Redis, ou pour tout lancer avec Compose)
- Une clé API pour un fournisseur compatible OpenAI :
  - OpenRouter : <https://openrouter.ai/keys>
  - Gemini (endpoint compatible OpenAI) : <https://aistudio.google.com/apikey>
- ou rien du tout : `FAKE_IA=true` fabrique un faux résumé sans appel réseau

## Installation

```bash
pnpm install
```

## Variables d'environnement

Créez `server/.env` (ignoré par git) avant de lancer l'API ou le worker :

```env
# --- OpenRouter (ou tout autre fournisseur compatible OpenAI) ---
AI_BASE_URL=https://openrouter.ai/api/v1
AI_API_KEY=sk-or-votre-cle
AI_MODEL=openrouter/free

# --- Alternative : Gemini via son endpoint compatible OpenAI ---
# AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
# AI_API_KEY=votre_cle_gemini
# AI_MODEL=gemini-3.8-flash

# true = faux résumé après 3 s, sans appel IA (pour s'entraîner)
FAKE_IA=false
```

| Variable | Défaut | Rôle |
|---|---|---|
| `AI_BASE_URL` | — (obligatoire) | URL de base du fournisseur ; `/chat/completions` est ajoutée automatiquement |
| `AI_API_KEY` | — (obligatoire) | Clé API envoyée dans l'en-tête `Authorization: Bearer` |
| `AI_MODEL` | — (obligatoire) | Identifiant du modèle (ex. `openrouter/free`, `gemini-3.8-flash`) |
| `FAKE_IA` | désactivé | `true` → faux résumé après 3 s, sans appel réseau |
| `REDIS_HOST` | `localhost` | Hôte Redis (`redis` dans Compose) |
| `API_URL` | `http://localhost:3000` | Cible du proxy Vite pour `/api` et `/socket.io` (côté `web`) |

`AI_BASE_URL`, `AI_API_KEY` et `AI_MODEL` sont obligatoires sauf en mode `FAKE_IA=true`. Les ports (3000, 5173, 6379) sont codés en dur.

## Démarrage en local

1. Créer `server/.env` (voir ci-dessus).
2. Démarrer Redis :

```bash
docker run -d --name redis -p 6379:6379 redis:8-alpine
```

3. Lancer le worker, l'API et la page dans trois terminaux :

```bash
pnpm --filter server worker
pnpm --filter server api
pnpm --filter web dev
```

4. Ouvrir <http://localhost:5173>.

## Démarrage avec Docker Compose

`compose.yaml` lance les quatre programmes dans des conteneurs (Redis n'est pas publié sur l'hôte) :

```bash
docker compose up --build    # puis Ctrl+C ou docker compose down
```

- Page : <http://localhost:5173>
- API : <http://localhost:3000>

`server/.env` doit exister : les services `api` et `worker` le lisent via `env_file`, et le service `web` reçoit `API_URL=http://api:3000` pour pointer son proxy Vite vers l'API. L'image (fichier `dockerfile`) utilise Node 24 + pnpm 12 et installe les dépendances avec `pnpm install --frozen-lockfile` avant de copier le code, pour garder le cache Docker.

## Utilisation de l'API

```bash
curl -X POST http://localhost:3000/api/summaries \
  -H 'Content-Type: application/json' \
  -d '{"text": "Votre texte à résumer, 20 caractères minimum."}'
```

- `202 { "jobId": "…" }` → le travail est en file ; `400 { "error": … }` si le texte fait moins de 20 caractères (corps JSON limité à 100 ko).
- Le navigateur s'abonne au `jobId` par WebSocket puis reçoit `done` (`{ jobId, summary }`) ou `failed` (`{ jobId }` après les 3 essais).
- Les jobs terminés sont purgés après 1 h, les échecs après 24 h.

## Commandes utiles

| Commande | Effet |
|---|---|
| `pnpm --filter server try` | Tester l'appel à l'IA seul |
| `pnpm --filter server typecheck` | Vérifier les types du serveur |
| `pnpm --filter web typecheck` | Vérifier les types de la page |

## Structure du projet

```
├── dockerfile            # image de dev : Node 24 + pnpm 12
├── compose.yaml          # redis + api + worker + web
├── server/               # API Express + worker BullMQ
│   └── src/
│       ├── api.ts        # POST /api/summaries + Socket.IO
│       ├── worker.ts     # consomme la file « summaries »
│       ├── queue.ts      # connexion Redis + file BullMQ
│       ├── summarize.ts  # appel de l'IA (ou faux résumé)
│       ├── env.ts        # charge server/.env (dotenv)
│       └── try.ts        # banc d'essai de l'appel IA
└── web/                  # page React + Vite
    └── src/
        ├── App.tsx       # formulaire, statut, WebSocket
        └── App.css
```
