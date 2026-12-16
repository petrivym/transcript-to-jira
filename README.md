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
