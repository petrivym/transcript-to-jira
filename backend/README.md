# Meeting-to-Action Tracker — Backend

Express API for analyzing meeting transcripts. Lives beside `frontend/` at the repo root. Claude integration is intentionally stubbed until a later task.

## Prerequisites

- Node.js 20+ (developed against Node 24)
- npm

## Installation

```bash
cd backend
npm install
cp .env.example .env
```

## Environment variables

Copy `.env.example` to `.env` and adjust as needed:

| Variable | Description | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` |
| `PORT` | HTTP listen port | `3000` |
| `FRONTEND_ORIGIN` | Allowed CORS origin (Vite default) | `http://localhost:5173` |

Do not commit `.env`. Do not expose these values to the Vite frontend.

## Development

```bash
npm run dev
```

Starts the server with file watching on `http://localhost:3000`.

Production-style start:

```bash
npm start
```

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness check → `{ "status": "ok" }` |
| `POST` | `/api/meetings/analyze` | Validates transcript; returns `501` until Claude is wired |

See [docs/api-contract.md](../docs/api-contract.md) for the full request/response contract.

### Example requests

```bash
curl http://localhost:3000/api/health

curl -X POST http://localhost:3000/api/meetings/analyze \
  -H "Content-Type: application/json" \
  -d "{\"transcript\":\"John: I will investigate the login issue.\"}"
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start with `--watch` |
| `npm start` | Start without watch |
| `npm run lint` | ESLint |
| `npm test` | Node.js built-in test runner |

## Testing

```bash
npm test
```

Tests cover the health endpoint, transcript validation, the `501` analyze stub, and the shared error JSON shape.
