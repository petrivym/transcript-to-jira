# Architecture & Flow Diagrams

Visual overview of how **Meeting-to-Action Tracker** works end-to-end.  
For detailed prose and field-level specifications, see [`docs/how-it-works.md`](./how-it-works.md) and [`docs/api-contract.md`](./api-contract.md).

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  User([User])

  subgraph FE["Frontend (React 19 + TypeScript + Vite + ELEKS UI)"]
    Step1["Step 1: TranscriptStep<br/>(paste text or upload .txt)"]
    Step2["Step 2: ReviewMeetingStep<br/>(edit actions, reject/restore)"]
    Step3["Step 3: ExportResultsStep<br/>(board, project, issue types, ADF preview)"]
    WizardState["MeetingWizard State<br/>meetingDraft, jiraConfig,<br/>issueTypeByActionId"]
    Step1 --> WizardState
    Step2 --> WizardState
    Step3 --> WizardState
  end

  subgraph BE["Backend (Node.js + Express ESM + Zod)"]
    MeetingAPI["POST /api/meetings/analyze"]
    PreVal["Pre-validation<br/>(Claude Haiku)"]
    Analyzer["Structured Analysis<br/>(Claude messages.parse)"]
    Validator["Deterministic Business<br/>Validator (no LLM)"]
    JiraAPI["/api/integrations/jira/*<br/>(connection, boards, projects,<br/>issue-types, issues)"]
    MeetingAPI --> PreVal --> Analyzer --> Validator
  end

  subgraph External["External Services"]
    Claude[("Anthropic API<br/>(Claude Structured Outputs)")]
    Jira[("Jira Cloud<br/>(REST v3 + Agile v1.0)")]
  end

  User --> FE
  Step1 -- "JSON or multipart/form-data" --> MeetingAPI
  Step3 -- "REST (no Jira creds in FE)" --> JiraAPI
  PreVal --> Claude
  Analyzer --> Claude
  JiraAPI -- "Basic Auth (server-side)" --> Jira
```

---

## 2. Three-Step Wizard User Flow

```mermaid
flowchart TD
  Start([Start]) --> S1["Step 1: Transcript<br/>Paste transcript or upload .txt"]
  S1 --> Analyze["POST /api/meetings/analyze"]
  Analyze -->|Error / Invalid transcript| S1Err["Show error banner<br/>(stay on Step 1)"]
  S1Err --> S1
  Analyze -->|200 OK| S2["Step 2: Review Outcomes<br/>• Actions: editable, reject/restore<br/>• Decisions, Risks, Open Questions: read-only<br/>• Usage, cost, model info"]

  S2 --> CheckValid{"validation.isValid<br/>& no client field errors?"}
  CheckValid -->|No| S2
  CheckValid -->|Yes| S3["Step 3: Create Jira Issues<br/>• Check Jira connection<br/>• Select Board → resolve Project<br/>• Select Issue Type per Action<br/>• Preview ADF description"]

  S3 --> Ready{"Readiness checks pass?<br/>(connected, board, project,<br/>issue types, summaries)"}
  Ready -->|No| S3
  Ready -->|Yes| Create["POST /api/integrations/jira/issues"]
  Create --> Results["Per-issue results<br/>(created key + browse URL / error)"]
  Results -->|Any failed?| Retry["Retry Failed Issues"]
  Retry --> Create
  Results -->|All succeeded| Done([Done])
```

---

## 3. Transcript Analysis Pipeline (Backend)

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant FE as Frontend (Step 1)
  participant Ctrl as meeting.controller
  participant Svc as meeting-analysis.service
  participant Claude as Anthropic API
  participant Val as analysis-business.validator

  User->>FE: Submit text or .txt file
  FE->>Ctrl: POST /api/meetings/analyze
  Ctrl->>Ctrl: Parse JSON or multipart (.txt, UTF-8)
  Ctrl->>Svc: processTranscriptInput({ transcript, source })
  Svc->>Svc: normalizeTranscript()<br/>(non-empty, max TRANSCRIPT_MAX_CHARACTERS)

  Svc->>Claude: prevalidateTranscriptWithClaude()<br/>[Haiku, Zod schema]
  Claude-->>Svc: status: valid | invalid | uncertain

  alt status === "invalid"
    Svc-->>FE: HTTP 422 TRANSCRIPT_NOT_CONVERSATION
  else valid or uncertain
    Svc->>Claude: analyzeTranscriptWithClaude()<br/>[CLAUDE_MODEL, adaptive thinking,<br/>zodOutputFormat(AnalysisSchema)]
    Claude-->>Svc: parsed_output + usage/cost
    Svc->>Val: validateAnalysisBusinessRules(transcript, analysis)
    Note over Val: Deterministic checks (no LLM):<br/>1. Exact evidence substring (hard)<br/>2. Unique IDs & relatedActionIds (hard)<br/>3. Soft-null ungrounded owner/due/priority<br/>4. Dedupe actions & remap links
    Val-->>Svc: { isValid, errors, warnings, analysis }
    Svc-->>FE: HTTP 200 { analysis, validation, usage, cost, modelInfo }
    FE->>User: Render Step 2 (ReviewMeetingStep)
  end
```

---

## 4. Jira Export & ADF Description Flow (Step 3)

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant FE as ExportResultsStep<br/>+ useJiraConfigurationData
  participant Builder as buildJiraIssuePayload<br/>(ADF Builder)
  participant BE as jira.service.js
  participant Jira as Jira Cloud API

  FE->>BE: GET /api/integrations/jira/test-connection
  BE->>Jira: GET /rest/api/3/myself
  Jira-->>BE: Account info
  BE-->>FE: Connected user

  FE->>BE: GET /api/integrations/jira/boards
  BE->>Jira: GET /rest/agile/1.0/board
  Jira-->>BE: Boards list
  BE-->>FE: Mapped boards

  User->>FE: Select Jira board
  FE->>BE: GET /api/integrations/jira/boards/:boardId/projects
  BE->>Jira: GET /rest/agile/1.0/board/{id}/project
  Jira-->>BE: Board projects (or empty → fallback to board.project)
  BE-->>FE: Destination project(s)

  Note over FE: 1 project → auto-resolved<br/>>1 projects → user selects project

  FE->>BE: GET /api/integrations/jira/projects/:projectKey/issue-types
  BE->>Jira: GET /rest/api/3/issue/createmeta/{key}/issuetypes
  Jira-->>BE: Creatable issue types
  BE-->>FE: Non-subtask issue types (Task first)

  loop For each active (non-rejected) Action
    FE->>Builder: buildJiraIssueDescription(action, draft)
    Builder-->>FE: ADF Document (rendered by AdfDescriptionPreview)
  end

  User->>FE: Click "Create Jira Issues"
  FE->>Builder: buildJiraIssuePayload(action, draft, issueTypeId)
  Note over Builder: Summary: "[AI-generated] " prefix (≤255 chars)<br/>Description: same ADF document as preview
  FE->>BE: POST /api/integrations/jira/issues

  loop For each issue in batch
    BE->>Jira: POST /rest/api/3/issue (ADF passthrough)
    Jira-->>BE: Created { id, key } or error
  end

  BE-->>FE: Per-issue results (succeeded + failed)
  FE->>User: Show Jira links & "Retry Failed Issues" if any failed
```

---

## 5. ADF Description Structure (Single Action → Jira Issue)

```mermaid
flowchart TD
  Action["Active Action Draft"] --> Builder["buildJiraIssueDescription(action, draft)"]
  Draft["ActiveMeetingDraft<br/>(non-rejected items)"] --> Builder

  Builder --> S1["1. Action description<br/>(action.description)"]
  Builder --> S2["2. Acceptance Criteria<br/>(action.acceptanceCriteria)"]
  Builder --> S3["3. Meeting details<br/>(Owner, Due date, Priority, Status)"]
  Builder --> S4["4. Related Decisions<br/>(linked via relatedActionIds only)"]
  Builder --> S5["5. Related Risks & Blockers<br/>(linked via relatedActionIds only)"]
  Builder --> S6["6. Related Open Questions<br/>(linked via relatedActionIds only)"]
  Builder --> S7["7. Missing Information<br/>(action.missingInformation)"]
  Builder --> S8["8. Evidence<br/>(action.evidenceQuote blockquote)"]

  S1 & S2 & S3 & S4 & S5 & S6 & S7 & S8 --> ADF["ADF Document (v1)"]
  ADF --> Preview["UI: AdfDescriptionPreview"]
  ADF --> Payload["API: POST /api/integrations/jira/issues"]
```

*Empty sections and rejected/unlinked outcomes are automatically omitted.*

---

## 6. CI & Security Pipeline (GitHub Actions)

```mermaid
flowchart LR
  Trigger["Push or Pull Request<br/>(all branches)"]

  Trigger --> CI_FE["ci.yml — Frontend<br/>npm ci → lint → type-check → test:run → build"]
  Trigger --> CI_BE["ci.yml — Backend<br/>npm ci → lint → npm test → unit tests"]
  Trigger --> Semgrep["semgrep.yml<br/>Semgrep CE (p/default + p/owasp-top-ten)"]
  Trigger --> Gitleaks["gitleaks.yml<br/>Gitleaks secret scan (full git history)"]

  Schedule["Weekly schedule"] --> Dependabot["dependabot.yml<br/>npm (/frontend, /backend) + github-actions (/)"]
```
