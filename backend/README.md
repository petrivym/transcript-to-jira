# Meeting-to-Action Tracker — Backend

Express API for accepting meeting transcripts and returning a multi-category meeting analysis (actions, decisions, risks, open questions) via Claude Structured Outputs. Lives beside `frontend/` at the repo root.

## Prerequisites

- Node.js **26+** (see repo root `.nvmrc`; Docker/CI use Node 26)
- npm

## Installation

```bash
cd backend
npm install
cp .env.example .env
```

## Environment variables

Copy `.env.example` to `.env` and adjust as needed:

| Variable                          | Description                                                                        | Default / example                   |
| --------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------- |
| `NODE_ENV`                        | Runtime environment                                                                | `development`                       |
| `PORT`                            | HTTP listen port                                                                   | `3000`                              |
| `FRONTEND_ORIGIN`                 | Allowed CORS origin (Vite default)                                                 | `http://localhost:5173`             |
| `ANTHROPIC_API_KEY`               | Anthropic API key                                                                  | `sk-ant-...`                        |
| `CLAUDE_MODEL`                    | Main analysis model ID                                                             | `claude-haiku-5-5`                  |
| `CLAUDE_MAX_TOKENS`               | Max output tokens for main analysis (room for adaptive thinking + structured JSON) | `32768`                             |
| `CLAUDE_ANALYSIS_EFFORT`          | Adaptive thinking effort for main analysis                                         | `medium`                            |
| `CLAUDE_PREVALIDATION_MODEL`      | Pre-validation model ID                                                            | `claude-haiku-5-5`                  |
| `CLAUDE_PREVALIDATION_MAX_TOKENS` | Max tokens for pre-validation                                                      | `256`                               |
| `TRANSCRIPT_MAX_CHARACTERS`       | Max transcript length                                                              | `100000`                            |
| `TRANSCRIPT_MAX_FILE_SIZE_MB`     | Max upload / JSON body budget                                                      | `1`                                 |
| `JIRA_BASE_URL`                   | Jira Cloud site URL (optional until connection test)                               | `https://your-domain.atlassian.net` |
| `JIRA_EMAIL`                      | Atlassian account email for Basic Auth                                             | —                                   |
| `JIRA_API_TOKEN`                  | Atlassian API token for Basic Auth                                                 | —                                   |

Do not commit `.env`. Do not expose these values to the Vite frontend.

**Deployment note:** set `CLAUDE_MODEL`, `CLAUDE_MAX_TOKENS` (`32768` recommended for Haiku adaptive thinking), and `CLAUDE_ANALYSIS_EFFORT` (`medium` default; use `high` for heavier reasoning) in the host environment if values are managed outside this repository.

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

| Method | Path                                     | Description                                                                                                     |
| ------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/health`                            | Liveness check → `{ "status": "ok" }`                                                                           |
| `POST` | `/api/meetings/analyze`                  | Normalize transcript, Haiku pre-validation, Haiku High analysis, business validation, usage/cost/model metadata |
| `GET`  | `/api/integrations/jira/test-connection` | Verify Jira Cloud Basic Auth via `/rest/api/3/myself`                                                           |

See [docs/api-contract.md](../docs/api-contract.md) for the full request/response contract.

### Example requests

```bash
curl http://localhost:3000/api/health

curl http://localhost:3000/api/integrations/jira/test-connection

curl -X POST http://localhost:3000/api/meetings/analyze \
  -H "Content-Type: application/json" \
  -d "{\"transcript\":\"John: I will investigate the login issue.\"}"

curl -X POST http://localhost:3000/api/meetings/analyze \
  -F "file=@./sample.txt"
```

## Scripts

| Script                                   | Purpose                                       |
| ---------------------------------------- | --------------------------------------------- |
| `npm run dev`                            | Start with `--watch`                          |
| `npm start`                              | Start without watch                           |
| `npm run lint`                           | ESLint                                        |
| `npm test`                               | Health + basic analyze smoke tests            |
| `npm run test:unit:validator`            | Business validator unit tests                 |
| `npm run test:integration:mat01`         | MAT-01 mocked integration                     |
| `npm run test:integration:regression`    | RR-01 regression                              |
| `npm run test:integration:prevalidation` | Pre-validation pipeline                       |
| `npm run evaluate:analyzer`              | Real Claude analyzer benchmark (billable)     |
| `npm run evaluate:haiku-experiment`      | Historical Haiku experiment runner (billable) |

## Testing

```bash
npm test
```

Prefer the focused integration scripts above for full mocked coverage. Real Anthropic evaluation scripts incur API cost.
