# Agent guide — transcript-to-jira

Short entrypoint for AI agents working in this repository.

## Layout

```text
frontend/   React 19 + TypeScript + Vite (ELEKS UI)
backend/    Node.js + Express (JavaScript ESM)
docs/       Shared documentation (API contract, etc.)
```

## Stack

- Node.js **26** (root `.nvmrc`; Docker `node:26-alpine`; CI `node-version-file: .nvmrc`). Do not use older system Node (e.g. 10).
- Frontend: React 19 + TypeScript + Vite, ELEKS UI (`@eleks-ui/components`, `@eleks-ui/theme`), `@mui/icons-material`, Vitest + React Testing Library, Prettier (`singleQuote: true`) and ESLint
- Backend: Node.js + Express (JavaScript ESM) — Zod, dotenv, cors, helmet

## Where instructions live

| Need | Source |
| --- | --- |
| Feature layout, barrels, named exports, arrow functions | `.cursor/rules/project-architecture.mdc` (always apply) |
| Where to put new code / reuse decisions | `.cursor/skills/architecture-guidelines/SKILL.md` |
| UI components, imports, theming, styling | `.cursor/skills/eleks-ui-design-system/SKILL.md` (canonical; keep `.claude/skills/eleks-ui/` in sync) |
| Tests | `.cursor/skills/react-testing/SKILL.md` |
| ELEKS MCP (Figma + component docs) | `.cursor/mcp.json` (canonical for Cursor). Keep root `.mcp.json` identical for other tooling. |

Do **not** edit vendored ELEKS UI sources under `frontend/src/components/eleks-ui/` unless explicitly asked.

## Useful scripts

Frontend (from `frontend/`):

- `npm run dev`
- `npm run test` / `npm run test:run`
- `npm run type-check`
- `npm run lint` / `npm run lint:fix`
- `npm run format` / `npm run format:check`
- `npm run validate` (lint + format check)
- `npm run build`

Backend (from `backend/`):

- `npm run dev` / `npm start`
- `npm test`
- `npm run lint`

API contract: `docs/api-contract.md`. How the app and AI integration work: `docs/how-it-works.md`. Backend setup: `backend/README.md`.

## Secrets

- `.env` is gitignored. Never commit tokens or credentials.
- Frontend API base URL: `frontend/.env` → `VITE_API_BASE_URL` (see `frontend/.env.example`).
- ELEKS MCP reads `FIGMA_ACCESS_TOKEN` via `${FIGMA_ACCESS_TOKEN}` interpolation in the MCP config — do not hardcode the token in repo files.
