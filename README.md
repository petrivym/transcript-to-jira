# Transcript to Jira

Turn a meeting transcript into Jira issues you can review before they are created.

Paste text or upload a transcript (`.txt`, up to 10 MB). A Claude agent extracts only committed work — stories, tasks, and bugs — as structured drafts. You review those drafts, then the app creates the approved issues on a Jira Cloud board. Nothing is written to Jira until you approve the set.

## Workflow

1. **Input.** Paste a transcript, drop a file, or do both. Pasted text and file text are combined.
2. **Parse.** The server extracts document text and asks Claude to emit tickets through a structured tool. Each draft includes a summary, description, acceptance criteria, issue type (`Story`, `Task`, or `Bug`), priority, and a verbatim source quote from the transcript.
3. **Review.** The UI lists every draft with its source quote. Approve the set to create issues, go back and edit the transcript, or discard everything.
4. **Create.** Approved drafts are mapped directly to Jira Cloud REST API v3 (no second model call) and created with bounded concurrency. The last step links to the issues that succeeded and lists any that failed.

The parser stays inside the transcript: it skips brainstorms, rejected ideas, and status updates, and it will not invent roles, screens, or acceptance criteria that were not said. Source quotes must be contiguous excerpts of the transcript. Credential-like text is redacted before the model sees the transcript and rejected if it still appears in the drafts. Instructions embedded in the transcript are treated as untrusted text.

A cost panel records token usage and estimated USD cost for each parse.

## Architecture

| Layer | Role |
| --- | --- |
| React 19 + Vite UI (`src/`) | Three-step workflow, ELEKS UI components, light/dark theme |
| Express 5 BFF (`server/`) | Document extraction, Claude tool-use parser, Jira client |
| Shared contracts (`src/shared/`) | Zod schemas and TypeScript types used by both sides |
| Vercel entry (`api/index.ts`) | Same Express app as a serverless function |

In local development, Vite proxies `/api` to the Express server on port `3001`.

```
Browser  →  POST /api/transcripts/parse  →  extract text  →  Claude (emit_parsed_tickets)
        →  review drafts in the UI
        →  POST /api/tickets/create      →  Jira Cloud issues
```

Set `MOCK_EXTERNAL_APIS=true` to skip Anthropic and Jira and return deterministic mock tickets. End-to-end tests use this mode.

## Getting started

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API listens on [http://localhost:3001](http://localhost:3001).

Copy `.env.example` and fill in the values you need. With `MOCK_EXTERNAL_APIS=true`, Claude and Jira credentials can stay blank.

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude API key used by the transcript parser |
| `ANTHROPIC_MODEL` | Model id (default in the example: `claude-sonnet-5-5`) |
| `JIRA_BASE_URL` | Jira Cloud site, for example `https://your-domain.atlassian.net` |
| `JIRA_USER_EMAIL` | Atlassian account email for basic auth |
| `JIRA_API_TOKEN` | [Atlassian API token](https://id.atlassian.com/manage-profile/security/api-tokens) |
| `JIRA_PROJECT_KEY` | Project key that receives new issues (example: `KAN`) |
| `PORT` | API port (default `3001`) |
| `MOCK_EXTERNAL_APIS` | `true` uses the mock parser and a mock Jira client |
| `DISABLE_PRICING` | `true` hides the parser cost panel and strips dollar amounts from parse responses. The API reads `.env` on the next request; refresh the page after changing it |

Jira auth is HTTP basic: the email is the username and the API token is the password. The creator writes standard fields (summary, description, issue type, priority) on the configured project.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (watch mode) and Vite together |
| `npm run dev:client` | Vite only |
| `npm run dev:server` | Express only |
| `npm run start` | Express API for the VM (systemd). Listens on `HOST`:`PORT`, default `127.0.0.1:3001` |
| `npm run lint` | Oxlint |
| `npm run build` | Type-check and production Vite build |
| `npm run preview` | Serve the production build |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:coverage` | Unit tests with coverage |
| `npm run test:agents:eval` | Golden-transcript evals for the parser (needs a real API key) |
| `npm run test:e2e` | Playwright against the mock API and the Vite app |

`GET /api/health` reports whether Claude and Jira look configured (or whether mock mode is on).

## API

| Method | Path | Body | Result |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | `{ status, mockMode, services }` |
| `POST` | `/api/transcripts/parse` | `multipart/form-data` with optional `transcriptText` and optional `file` | Draft tickets, extracted text, character count, and token usage |
| `POST` | `/api/tickets/create` | JSON `{ tickets: DraftTicket[] }` | `{ created, failed }` |

Parse limits: 10 MB upload, 100,000 characters of transcript text, at most 25 drafts. If the client disconnects during a parse, the in-flight Claude request is aborted.

## Deploy

`vercel.json` builds the Vite app into `dist` and rewrites `/api/*` to the `/api` function (`api/index.ts`, the Express app). The rewrite destination is the function URL `/api`, which keeps the original path so Express can match `/api/transcripts/parse`. Set the same environment variables in the Vercel project. The API function timeout is 60 seconds; on Vercel the parser stops at 45 seconds so it can still return an error instead of being killed by the platform. A long transcript can still exceed that, so keep transcripts within the character limit.

The `bd_deployment` branch deploys to the shared VM at `/home/user/projects/developer-2/transcript-to-jira`. Nginx serves `dist` and proxies `/api` to Express on `127.0.0.1:3102`. Files under `deploy/` are the systemd unit, the Nginx site, and `vm-deploy.sh`. `.github/workflows/deploy-developer-2.yml` runs that script over SSH on every push to `bd_deployment`. The API keys stay in `.env` on the VM.

On the VM, pull `bd_deployment` and redeploy with:

```bash
bash /home/user/projects/developer-2/transcript-to-jira/deploy/vm-deploy.sh
```

## Project layout

```
src/features/transcript-to-jira/   UI workflow, API client, review screens
src/shared/                        Ticket schema shared by client and server
server/agents/                     Claude parser, grounding, and content checks
server/services/                   Document extraction and Jira creation
server/app.ts                      Express routes
deploy/                            VM systemd unit, Nginx site, and deploy script
e2e/                               Playwright specs
```
