# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Meeting-to-Action Tracker: the user pastes or uploads a meeting transcript, Claude extracts structured outcomes (Actions, Decisions, Risks, Open Questions), the user reviews/edits them, and each Action is exported as one Jira issue. A three-step wizard: **Transcript → Review Outcomes → Jira Export**.

**Implemented vs planned:** read `docs/product-decisions.md` first. Notably, Jira Assignee / Due Date / Priority are **not yet mapped to native Jira fields**: today `createJiraIssues` sends only project, issue type, summary and ADF description. Don't describe planned behavior as existing.

## Stack and layout

```text
frontend/   React 19 + TypeScript + Vite, ELEKS UI, Vitest + React Testing Library
backend/    Node.js 26 + Express 5 (JavaScript ESM), Zod 4, Anthropic SDK, dotenv/cors/helmet/multer
docs/       api-contract.md, how-it-works.md, product-decisions.md, architecture-diagrams.md, reports, superpowers/specs
.github/    workflows: ci, publish-images, gitleaks, semgrep; dependabot
compose.yaml, compose.deploy.yaml, */Dockerfile, frontend/nginx.conf
```

Requires **Node 26** (`.nvmrc`); don't use an older system Node.

## Commands

Frontend (from `frontend/`): `npm run dev` (port 5173), `npm run test:run` / `npm test` (watch), `npm run type-check`, `npm run lint[:fix]`, `npm run format[:check]`, `npm run validate` (lint + format check), `npm run build`.
Single test: `npx vitest run --config vitest.config.ts path/to/file.test.tsx` (add `-t "name"`).

Backend (from `backend/`; copy `.env.example` to `.env`, needs `ANTHROPIC_API_KEY`): `npm run dev` (port 3000), `npm start`, `npm test`, `npm run lint`.
Single test: `node --test tests/unit/jira.service.test.js`.
Other suites: `test:unit:validator`, `test:unit:haiku-experiment`, `test:integration:mat01`, `test:integration:regression`.
`npm run evaluate:analyzer -- --run-id=<unique> --label=...` calls the real Claude API (**billable**); use a unique run-id so the baseline isn't overwritten. All other tests mock Claude and Jira.

Docker: `docker compose up --build -d` (root `compose.yaml`, port 8080, Nginx serves the SPA and proxies `/api` to the backend).

## Testing and validation

- **CI (`.github/workflows/ci.yml`)** runs on every push/PR. Frontend: `lint`, `type-check`, `test:run`, `build` (it does **not** run `format:check`; run `npm run validate` locally). Backend: `lint`, `npm test`, `test:unit:validator`, `test:unit:haiku-experiment`.
- `publish-images.yml` publishes GHCR images on push to `stage`. `gitleaks.yml` and `semgrep.yml` are security scans (not reviewed in detail).
- **CI gaps:** the `test:integration:*` scripts are not run by CI. Three backend test files are in no npm script and never run: `tests/unit/{calculate-claude-cost,claude-parse-response,production-haiku-config}.test.js`. `npm test` runs a fixed file list, so new backend test files must be added to a script.
- Before finishing frontend work: `npm run validate`, `npm run type-check`, `npm run test:run`. Backend: `npm run lint` and the relevant test scripts.

## Architecture

State for Steps 2–3 (`meetingDraft`, `activeStep`, `jiraConfig`, `issueTypeByActionId`) lives in `MeetingWizard` (`frontend/src/features/meeting-wizard/`); no global state manager.

Backend analyze pipeline (`POST /api/meetings/analyze`, orchestrated in `services/meeting-analysis.service.js`):
1. `normalizeTranscript`: length/emptiness checks only; the string is never altered (evidence is later matched as an exact substring).
2. Main analysis (`claude-analysis.service.js`): the single AI agent, one `anthropic.messages.parse` call, adaptive thinking, `zodOutputFormat(AnalysisSchema)`. Its output starts with `inputValidation` (`valid | invalid | uncertain` + `reason`); `invalid` → outcomes discarded, 422 `TRANSCRIPT_NOT_CONVERSATION` with empty arrays. Deterministic input checks (empty, file type/size, character limit, UTF-8) stay outside the agent. System prompt in `prompts/meeting-analysis.prompt.js`; the user message is the transcript only.
3. Deterministic business validation (`validators/analysis-business.validator.js`, not an LLM): drops items whose evidence quote isn't an exact substring (including nested Acceptance Criteria), checks IDs and `relatedActionIds` (a Decision/Risk/Open Question with no surviving Action link is dropped: there are no meeting-level outcomes), soft-nulls unsupported owner/due/priority, dedupes Actions with identical normalized summary + owner.

Things that are easy to get wrong:
- `validation.isValid === false` is NOT an HTTP error: the analysis is returned with the findings. Claude/network errors return `{ error: { code, message } }`; usage/`modelInfo` may still be in the details.
- Usage/cost is computed from the response before asserting `stop_reason`/`parsed_output`.
- Each Action carries `jiraIssueType` (`Task` | `Bug`, AI-classified, default Task) and nested `acceptanceCriteria` (each with an evidence quote). Relationships between Actions and Decisions/Risks/Open Questions come **only** from `relatedActionIds`, never from text or `relatedActionSummary`.
- Step 2 shows all Actions in one list (`status: candidate` Follow-ups, i.e. unowned acknowledged work, sit alongside confirmed ones; the card header shows the Task/Bug badge, no status badge); each accepted Follow-up is exported as one unassigned Jira Task. Step 2 lets users edit Actions (summary, description, owner, free-text due date, priority, Acceptance Criteria edit/reject/restore) and also Decisions, Risks, Open Questions; items can be rejected/restored. Rejected items are excluded from Jira export.
- Jira (`/api/integrations/jira/*`): credentials stay server-side. The same builder (`buildJiraIssueDescription`) produces the UI ADF preview and the request payload; summaries get an `[AI-generated] ` prefix (`formatAiGeneratedJiraSummary`).
- Changing the prompt, schema or model means updating `frontend/src/shared/api/types.ts` and docs. After prompt/schema/model changes run `evaluate:analyzer` with a new run-id.

## Conventions and restrictions

Frontend (`frontend/src/`; full rules in `frontend/.claude/rules/project-architecture.md`):
- Feature-based layout (`features/<feature>/{components,hooks,helpers,constants,types}`); move to `shared/` only when used by several features; no extra layers (services/repositories/adapters) without a concrete need.
- Named exports only (no default exports, including `App`); arrow functions only (ESLint `func-style: expression`); explicit barrels (`index.ts` / `index.tsx`), no `export *`; internal imports target implementation files, not the module's own index.
- No `@/` alias: use relative imports and the `@eleks-ui/*` aliases. Prettier: single quotes.
- **UI: import components from `@eleks-ui/components` only. Never import from `@mui/material` or `@material-ui/core`.** Icons come from `@mui/icons-material`. This is stated in the skill but not enforced by ESLint, so check it yourself.
- Do not edit vendored sources in `frontend/src/components/eleks-ui/` (ESLint-ignored).

Backend: JavaScript ESM, layering routes → controllers → services, with `helpers/`, `validators/`, `schemas/`, `prompts/`, `errors/`; Zod for schemas; see `backend/.claude/skills/express-backend-best-practices`.

Hard constraints:
- Jira credentials (`JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`) and `ANTHROPIC_API_KEY` stay on the backend; never send to the frontend, never log, never commit (`.env` is gitignored).
- Jira descriptions are ADF documents.
- Never guess Jira account IDs; resolve users and field IDs from Jira metadata (see `docs/product-decisions.md`).
- Acceptance Criteria must be grounded in transcript evidence; never invent requirements.
- Do not modify Jira Status.
- Claude integration = structured outputs + deterministic validation; don't add unvalidated free-form model output.
- Preserve existing architecture; avoid refactors that only rename or move things.

## Documentation map

| Need | Where |
| --- | --- |
| Implemented vs planned requirements, doc/code inconsistencies | `docs/product-decisions.md` |
| AI flow, schema, prompt, validation codes, file map for changing behavior | `docs/how-it-works.md` |
| HTTP contract (analyze endpoint; **no Jira endpoints documented yet**) | `docs/api-contract.md` |
| Backend setup/env | `backend/README.md`, `backend/.env.example` |
| Docker and GHCR deploy | `README.md` |
| Diagrams, cost/refactoring reports, UI specs | `docs/architecture-diagrams.md`, `docs/claude-cost-audit-report.md`, `docs/refactoring-report-claude-usage-path.md`, `docs/superpowers/specs/` |
| Tooling instructions for other agents | `AGENTS.md` (its `.cursor/...` paths are partly stale; see below) |

Agent tooling locations: Cursor rules/skills/MCP are in `frontend/.cursor/` (no root `.cursor/`); the Cursor backend skill is at `backend/cursor/skills/`; Claude skills are in `frontend/.claude/skills/` (`architecture-guidelines`, `eleks-ui-design-system`, `react-testing`) and `backend/.claude/skills/`. The ELEKS MCP config (`eleks-ui`, reads `${FIGMA_ACCESS_TOKEN}`) exists identically in root `.mcp.json`, `frontend/.mcp.json` and `frontend/.cursor/mcp.json`; keep them identical and never hardcode the token. Keep the `eleks-ui-design-system` skill copies in `frontend/.cursor/skills/` and `frontend/.claude/skills/` in sync.
