# Product decisions

Established product requirements for Meeting-to-Action Tracker (transcript → Jira), with an honest status for each against the **current source code**.

Status legend:

- **Implemented** — verified in source (file references given).
- **Partial** — some of the requirement exists; the gap is stated.
- **Planned** — a requirement that is not implemented yet. Do not describe it as existing behavior.

Verified against the repository on branch `feature/SCRUM-45/init-UI`. Where this file and another doc disagree, the code wins; known doc/code mismatches are listed in [section 4](#4-documentation-vs-code-inconsistencies).

Related: [`how-it-works.md`](./how-it-works.md) (AI flow, schema, validation), [`api-contract.md`](./api-contract.md) (HTTP contract), [`../CLAUDE.md`](../CLAUDE.md).

---

## 1. Requirements and status

### 1.1 Workflow

| Requirement | Status | Notes |
| --- | --- | --- |
| Three-step workflow: Transcript → Review Outcomes → Jira Export | **Implemented** | `features/meeting-wizard/components/{TranscriptStep,ReviewMeetingStep,ExportResultsStep}`, orchestrated by `MeetingWizard`. State lives in `MeetingWizard`; there is no global state manager. |

### 1.2 Outcome model

| Requirement | Status | Notes |
| --- | --- | --- |
| Actions, Decisions, Risks and Open Questions are separate outcome types | **Implemented** | `backend/src/schemas/analysis.schema.js` defines four distinct schemas under `AnalysisSchema`. |
| `relatedActionIds` is the only source of relationships | **Implemented** | Schema: Decisions, Risks and Open Questions carry `relatedActionIds`; Actions and Acceptance Criteria do not. Meeting-level outcomes are not supported: the prompt returns a Decision, Risk or Open Question only when it relates to an Action, and the validator drops any with no Action link (`UNLINKED_OUTCOME_DROPPED`); the Step 2 "Meeting-level Outcomes" section was removed. Prompt forbids inferring links from similar words. Validator checks unknown refs and remaps after dedupe. Frontend: `groupOutcomesByAction.ts` ("never `relatedActionSummary` or text matching") and `buildJiraIssueDescription.ts` (`isActiveLinkedOutcome`). `relatedActionSummary` on Open Questions is a display hint only. On Step 2 the AI's links are kept as `suggestedActionIds`; `relatedActionIds` starts empty and is filled only when the user clicks Add / Add All in an Action's Related Context, so only added items reach the Jira description. |
| One Jira issue per distinct Action | **Implemented** (UI/export) | `ExportResultsStep` exports every Action whose `reviewStatus !== 'rejected'`, one issue each (`createJiraIssues` loops and POSTs one issue per item). |
| Open Follow-ups become separate Jira tickets | **Implemented** | Candidate Actions (unowned work the team acknowledged: TS-05 API documentation, TS-09 deployment configuration review) appear in Step 2 in the same Actions list as confirmed Actions (no separate section and no Committed / Needs owner badge; the card header shows the Task/Bug badge); users can edit, reject and restore them. Each accepted Follow-up is exported as one Task, Unassigned, due date empty unless known, with Evidence and Missing Information in the description. Suggestions and discussion topics (TS-04) never become Follow-ups (prompt + SUGGESTION_NOT_FOLLOW_UP); duplicates are folded in validation and Step 3 never re-creates a created issue. |
| Merge statements describing the same deliverable; do not merge independent tasks | **Partial** | Prompt asks to "identify multiple independent action items" and "avoid generating duplicate outcomes" (no explicit same-deliverable merge rule). Deterministic dedupe in `analysis-business.validator.js` (`dedupeActionsWithRemap`) only folds Actions with identical normalized `summary` + `ownerName`. Merging semantically equal Actions with different wording is left to the model. |

### 1.3 Acceptance Criteria

| Requirement | Status | Notes |
| --- | --- | --- |
| Criteria must be grounded in transcript evidence; never invent requirements | **Implemented** | Schema: each criterion has `evidence.quote`. Prompt `<acceptance_criteria_rules>`: extract only when the transcript explicitly states how success/completion is judged; `[]` otherwise. Validator `validateNestedAcceptanceCriteria` drops criteria whose quote is not an exact transcript substring. |
| Extracted by AI, returned by Backend | **Implemented** | Nested as `action.acceptanceCriteria` in the `/api/meetings/analyze` response. |
| Editable by users on Step 2 | **Implemented** | `ActionItemCard` renders `EditableAcceptanceCriterionCard` per criterion (edit, reject, restore). Note: users **cannot add** a new criterion; the section is shown only when the AI returned at least one. |
| Included in Jira ADF descriptions | **Implemented** | `buildJiraIssueDescription` adds an "Acceptance Criteria" bullet list (non-rejected, non-empty criteria only). |

### 1.4 Issue type

| Requirement | Status | Notes |
| --- | --- | --- |
| AI classifies every Action as Task or Bug | **Implemented** | Schema `jiraIssueType: z.enum(['Task','Bug'])`; prompt defaults to Task when unsure; validator coerces anything else to Task. |
| Issue type is mapped to the native Jira field | **Implemented** | Frontend picks the Jira issue type id from project metadata (`validateJiraCreationReadiness.ts`: preferred name from `action.jiraIssueType`, resolved against `GET .../projects/:key/issue-types`). Backend sends `fields.issuetype = { id }`. Users can change it per Action in Step 3. |

### 1.5 Native Jira fields (Assignee, Due Date, Priority)

| Requirement | Status | Notes |
| --- | --- | --- |
| Assignee (Owner) mapped to native Jira field | **Implemented** | `analyze` adds `assigneeMatch` per Action (the analysis AI decides: the system prompt lists active Jira users from `GET /api/integrations/jira/users` as numbered refs and the model returns `ownerJiraRefs`; the server only maps refs back to real account IDs, no name matching in code; one ref → preselected, several → user must confirm, none → Unassigned, which never blocks). Step 2 and Step 3 share one Owner dropdown stored on the draft (`assignee`). On Step 3 an owner not assignable in the chosen project (`GET .../projects/:key/assignable-users`) is reset to Unassigned and highlighted. `createJiraIssues` re-validates the user against the project, sends `fields.assignee.accountId` (omitted when Unassigned) and verifies it (warning if Jira did not apply it). Owner text stays in "Meeting details" only for Unassigned issues; Status is no longer listed. |
| Priority mapped to native Jira field | **Implemented** | Resolved from createmeta on the backend. |
| Due Date mapped to native Jira field | **Implemented** | Step 2 and Step 3 share a date picker (`dueDate`, `YYYY-MM-DD`, clearable). Absolute dates in `dueDateText` are pre-filled; relative wording ("Friday") is shown as a hint and, while no date is picked, kept as text under "Meeting details". `createJiraIssues` sends `fields.duedate` (invalid dates fail that issue; Jira rejects it if the project's create screen lacks the field). |
| Resolve Jira users and field IDs from Jira metadata; never guess account IDs | **Implemented** | Users, assignable users, issue types and createmeta priorities all come from Jira (`/users`, `/projects/:key/assignable-users`, `/issue-types`, createmeta); account IDs are never generated by the AI. |
| Unmatched owner → issue left unassigned, original owner preserved in Description | **Implemented** | No match → Unassigned (valid, never blocks); the transcript owner is written to "Meeting details" only when the issue is Unassigned. |
| Due Date is editable on Step 2 | **Partial** | `ActionItemCard` has an editable **Due Date** field, but it edits free text `dueDateText` (relative wording such as "Friday" is preserved; the prompt forbids converting to calendar dates). Jira's `duedate` needs an ISO date, so a conversion/date-picker decision is open (see section 5). |
| Priority | **Implemented** | Editable on Step 2 (Highest/High/Medium/Low/not specified). Step 3 sends the priority name per issue; `createJiraIssues` resolves the Jira priority id from the project's create metadata (`GET /rest/api/3/issue/createmeta/{project}/issuetypes/{issueTypeId}`, cached per project + issue type) by exact name match and sets `fields.priority.id`. If the Action has no priority, the project doesn't offer it, or the lookup fails, the field is omitted. Priority is no longer written into the ADF description. |
| Do not modify Jira Status | **Implemented** (by absence) | No code calls Jira transitions or sets status. Caution: the ADF "Status:" line shows the **Action** status label (Committed / Needs owner, `formatActionStatusLabel`), not a Jira status. |

---

## 2. Technical constraints

- **Frontend:** React 19, TypeScript, Vite, ELEKS UI (`@eleks-ui/components`, `@eleks-ui/theme`), icons from `@mui/icons-material`.
- **Never import from `@mui/material` or `@material-ui/core`** in application code. Use `@eleks-ui/components`. This rule is stated in `frontend/.claude/skills/eleks-ui-design-system/SKILL.md` and `frontend/.cursor/skills/...`; no application code under `features/` or `shared/` currently violates it. It is **not enforced by ESLint** (`frontend/eslint.config.js` has no `no-restricted-imports`). Only the vendored `src/components/eleks-ui/` imports `@mui/material`, and it is ESLint-ignored and must not be edited.
- **Backend:** Node.js 26, Express 5, JavaScript ESM, Zod 4.
- **Claude integration:** Structured Outputs (`messages.parse` + `zodOutputFormat(AnalysisSchema)`) followed by deterministic business validation (no second LLM call). Model/effort/limits come from env.
- **Jira credentials stay server-side.** Basic Auth is built in `jira.service.js`; the frontend only calls `/api/integrations/jira/*` and never receives the token.
- **Jira descriptions use ADF.** Built on the frontend by `buildJiraIssueDescription` (same builder for UI preview and payload); the backend passes valid ADF through and converts plain strings with `textToAdf`.
- **Preserve existing architecture and conventions:** feature-based frontend layout, named exports, arrow functions, explicit barrels (see `frontend/.claude/rules/project-architecture.md`); backend layering routes → controllers → services, with helpers/validators/schemas/prompts.

---

## 3. Planned work implied by these decisions

Not implemented; listed so nobody assumes it exists:

1. Backend endpoint(s) to resolve Jira users (assignable users for the destination project) and to read project field metadata/IDs.
2. Owner → assignee matching using that metadata only; unmatched owner → no assignee, original owner kept in Description.
3. Map `priority` and due date to native Jira fields (`priority`, `duedate`), using ids/names discovered from Jira metadata rather than hardcoded.
4. Extend the `POST /api/integrations/jira/issues` item shape (and `docs/api-contract.md`) accordingly.
5. A normalized date for Step 2 Due Date if the native field is to be set.
6. Decide whether users may add Acceptance Criteria manually on Step 2.

---

## 4. Documentation vs code inconsistencies

Found while verifying. None of these has been fixed in the original docs.

| # | Document | Says | Code actually |
| --- | --- | --- | --- |
| 1 | `docs/api-contract.md` | (no Jira section; no `jiraIssueType` in the Action example) | Jira endpoints exist under `/api/integrations/jira/*`; `jiraIssueType` is a required Action field. `how-it-works.md` links to the contract for Jira, but it does not cover it. |
| 2 | `docs/how-it-works.md` §5.3 | Action schema table has no `jiraIssueType` | Field exists in schema, prompt, validator and frontend types. |
| 3 | `docs/how-it-works.md` §1, §7 | "actions are editable, other categories are read-only" | Step 2 also has `EditableDecisionCard`, `EditableRiskCard`, `EditableOpenQuestionCard`. |
| 4 | `docs/how-it-works.md` §3.1 ADF table | Includes an "Evidence" blockquote section | `buildJiraIssueDescription` emits no Evidence section (the `AdfBlockquoteNode` type exists but is unused by the builder). |
| 5 | `docs/how-it-works.md` §3.1 | Issue type defaults to Task | Default follows `action.jiraIssueType` (Task or Bug), falling back to Task. |
| 6 | `docs/superpowers/specs/2026-12-11-review-reject-restore-design.md` | "Remove Due Date from Action UI only" | `ActionItemCard` currently renders an editable Due Date field. Either the spec was superseded or the field was re-added; the Step 2 Due Date requirement in this file matches the code. |
| 7 | `AGENTS.md` | Skills/rules/MCP live in root `.cursor/...`; mirror in `.claude/skills/eleks-ui/` | There is no root `.cursor/`. Rules/skills/MCP are in `frontend/.cursor/`; Claude copies in `frontend/.claude/` (skills, rules) and `backend/.claude/`; the backend Cursor skill is at `backend/cursor/skills/` (no leading dot). The Claude skill dir is `eleks-ui-design-system`, not `eleks-ui`. |
| 8 | `backend/.env.example` | Omits `JIRA_PROJECT_KEY` | `backend/src/config/env.js` reads it (documented in `how-it-works.md` §4). |
| 9 | `backend/package.json` scripts | — | Three test files are in no npm script and so never run by `npm test` or CI: `tests/unit/calculate-claude-cost.test.js`, `tests/unit/claude-parse-response.test.js`, `tests/unit/production-haiku-config.test.js`. Also `test:integration:mat01` and `:regression` exist but CI does not run them. |

---

## 5. Open questions

- Due Date: keep free text, switch to a date picker, or parse relative wording against the meeting date? The prompt currently forbids calendar conversion.
- Should Priority mapping be in scope with Assignee/Due Date (it is the same mechanism)?
- How should owner matching behave on ambiguous matches (two users with the same name)? Presumed: leave unassigned.
- Should users be able to add Acceptance Criteria on Step 2?
- Should the ADF "Status:" line be renamed to avoid confusion with Jira Status?
