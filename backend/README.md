# Meeting-to-Action Tracker — Backend

Express API for accepting meeting transcripts and generating one Jira ticket draft with Claude Structured Outputs. Lives beside `frontend/` at the repo root.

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
| `ANTHROPIC_API_KEY` | Anthropic API key | `sk-ant-...` |
| `CLAUDE_MODEL` | Claude model ID | `claude-sonnet-5-5` |
| `CLAUDE_MAX_TOKENS` | Max output tokens (default `2048`) | `2048` |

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
| `POST` | `/api/meetings/analyze` | Validate/normalize transcript, analyze with Claude, return ticket draft + validation |

See [docs/api-contract.md](../docs/api-contract.md) for the full request/response contract.

### Example requests

```bash
curl http://localhost:3000/api/health

curl -X POST http://localhost:3000/api/meetings/analyze \
  -H "Content-Type: application/json" \
  -d "{\"transcript\":\"John: I will investigate the login issue.\"}"

curl -X POST http://localhost:3000/api/meetings/analyze \
  -F "file=@./sample.txt"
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

Tests cover the health endpoint and earlier analyze behavior. Prefer manual curls against the current contract while Claude remains out of scope.
