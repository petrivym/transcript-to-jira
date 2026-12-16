# Meeting-to-Action Tracker

Monorepo with a Vite frontend and an Express backend.

```text
frontend/   React + TypeScript + Vite UI
backend/    Node.js + Express API
docs/       Shared docs (API contract)
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Runs on [http://localhost:5173](http://localhost:5173).

## Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Runs on [http://localhost:3000](http://localhost:3000). See [backend/README.md](backend/README.md) and [docs/api-contract.md](docs/api-contract.md).

## Docker (production)

Requires Docker Engine + Compose v2. Compose project/containers are named `transcript-to-jira` / `transcript-to-jira-*`. Only one host port is published (Nginx); the API stays on the Compose network and is reached via `/api`.

```bash
cp .env.example .env
# Set ANTHROPIC_API_KEY and FRONTEND_ORIGIN (match APP_HOST_PORT / public URL).
# Optional: change APP_HOST_PORT if 8080 is already used on the server.

docker compose up --build -d
```

App: `http://localhost:${APP_HOST_PORT:-8080}`  
Health: `GET /api/health` (proxied), Nginx probe: `GET /healthz`

```bash
docker compose ps
docker compose logs -f
docker compose down
```
