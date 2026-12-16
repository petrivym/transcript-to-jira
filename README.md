# Meeting-to-Action Tracker

Monorepo with a Vite frontend and an Express backend.

```text
frontend/   React + TypeScript + Vite UI
backend/    Node.js + Express API
docs/       Shared docs (API contract)
```

## Node.js

**Standard version: Node.js 26** (root `.nvmrc` / `.node-version`). Same major is used in Docker (`node:26-alpine`) and CI.

```bash
nvm install   # or: nvm use
node -v       # expect v26.x
```

`frontend` / `backend` `package.json` → `"engines": { "node": ">=26" }`.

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

## Docker (local build)

Requires Docker Engine + Compose v2. Builds images from this repo (`compose.yaml`). Compose project/containers are named `transcript-to-jira` / `transcript-to-jira-*`. Only one host port is published (Nginx); the API stays on the Compose network and is reached via `/api`.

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

## Docker (server deploy from GHCR)

No application source is required on the server. Pull prebuilt images with `compose.deploy.yaml`.

### Files on the server

| File | Purpose |
| --- | --- |
| `compose.deploy.yaml` | Stack definition (images, healthchecks, ports) |
| `backend.env` | Backend secrets/runtime env only (`env_file`; never passed to frontend) |
| `.env` (optional) | Compose interpolation: `IMAGE_TAG`, `APP_HOST_PORT` |

Copy templates from the repo:

```bash
# From a machine that has the repo (or CI artifact):
cp compose.deploy.yaml /path/on/server/
cp backend.env.example /path/on/server/backend.env
# Edit backend.env: ANTHROPIC_API_KEY, FRONTEND_ORIGIN (public URL), optional Jira vars.
```

Optional `/path/on/server/.env`:

```bash
IMAGE_TAG=stage
APP_HOST_PORT=8080
```

Images (default tag `stage`):

- `ghcr.io/petrivym/transcript-to-jira-backend:${IMAGE_TAG:-stage}`
- `ghcr.io/petrivym/transcript-to-jira-frontend:${IMAGE_TAG:-stage}`

Nginx SPA + `/api` → backend `:3000` is baked into the frontend image.

### Deploy commands

```bash
cd /path/on/server

# If the GHCR packages are private:
# echo "$GHCR_TOKEN" | docker login ghcr.io -u USERNAME --password-stdin

docker compose -f compose.deploy.yaml pull
docker compose -f compose.deploy.yaml up -d

docker compose -f compose.deploy.yaml ps
docker compose -f compose.deploy.yaml logs -f
docker compose -f compose.deploy.yaml down
```
