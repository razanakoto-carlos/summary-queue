# summary-queue

Résumer un texte avec une IA, en arrière-plan.

Vous collez un texte dans une page web. Le serveur répond tout de suite « bien reçu », un worker demande le résumé à l'IA, puis la page l'affiche toute seule, sans rechargement.

**Stack :** Node.js, TypeScript, Express, BullMQ, Redis, Socket.IO, Gemini, React, Vite, pnpm et Docker.

## Comment ça marche

```
web (React) ──► api (Express) ──► BullMQ + Redis ──► worker ──► IA (Gemini)
     ▲                                                             │
     └────────────────── WebSocket : « ton résumé est prêt » ◄──────┘
```

| Programme | Rôle | Port |
|---|---|---|
| `web` | La page React | 5173 |
| `api` | Reçoit le texte et prévient le navigateur | 3000 |
| `worker` | Appelle l'IA | — |
| `redis` | Conserve la file d'attente | 6379 |

L'API ne fait **jamais** le travail : elle dépose une commande dans la file et répond `202`. Le worker la traite à son rythme, avec réessais en cas d'erreur.

## Prérequis

- Node.js 24 (minimum 22.9) et pnpm
- Docker
- Une clé API Gemini gratuite : <https://aistudio.google.com/apikey>

## Démarrage

1. Copier `.env.example` vers `.env` et renseigner `GEMINI_API_KEY` (mettre `FAKE_AI=true` pour s'entraîner sans consommer de quota).
2. Installer les dépendances :

```bash
pnpm install
```

3. Démarrer Redis :

```bash
docker run -d --name redis -p 6379:6379 redis:8-alpine
```

4. Lancer le worker, l'API et la page dans trois terminaux :

```bash
pnpm --filter server worker
pnpm --filter server api
pnpm --filter web dev
```

Puis ouvrir <http://localhost:5173>.

## Commandes utiles

| Commande | Effet |
|---|---|
| `pnpm --filter server try` | Tester l'appel à l'IA seul |
| `pnpm --filter server typecheck` | Vérifier les types du serveur |
| `pnpm --filter web typecheck` | Vérifier les types de la page |
