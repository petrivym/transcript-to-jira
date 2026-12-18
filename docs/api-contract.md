# API contract

Base URL (development): `http://localhost:3000`

## GET /api/health

Health check for the backend service.

### Response `200 OK`

```json
{
  "status": "ok"
}
```

## POST /api/meetings/analyze

Accept a meeting transcript, normalize it, and analyze it with a **single Claude agent** (`CLAUDE_MODEL`, default `claude-haiku-5-5` with `CLAUDE_ANALYSIS_EFFORT=medium` adaptive thinking, Structured Outputs). The same call first judges whether the text is a plausible conversation (`inputValidation`: `valid` \| `invalid` \| `uncertain` plus a `reason`) and then extracts a multi-category meeting analysis, followed by deterministic business validation. The response carries validation, usage/cost, and `modelInfo` metadata.

If the agent reports `invalid`, no outcomes are produced: the API responds with HTTP `422` `TRANSCRIPT_NOT_CONVERSATION`, the agent's `inputValidation` (including `reason`), empty `analysis` arrays and the call's `usage` / `cost` (see errors below). `uncertain` input is still analyzed and the verdict is returned on success.

Deterministic checks never reach the agent: empty/whitespace text, character limit, file type (`.txt`), file size and UTF-8 decoding errors fail with `400` / `413` / `415` before any Claude call.

Configured limits (defaults; overridable via env):

- `TRANSCRIPT_MAX_CHARACTERS` — default `100000`
- `TRANSCRIPT_MAX_FILE_SIZE_MB` — default `1` (also used as the JSON body size budget)

### JSON request (`application/json`)

```json
{
  "transcript": "John: I'll fix the authentication bug by Thursday."
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `transcript` | `string` | Required. Must not be empty or whitespace-only. Maximum length from `TRANSCRIPT_MAX_CHARACTERS`. Content is otherwise left unchanged (no trim of the stored value). |

### Multipart request (`multipart/form-data`)

| Field | Type | Rules |
| --- | --- | --- |
| `file` | file | Exactly one file. Extension must be `.txt` (case-insensitive). UTF-8 text; BOM is stripped if present. Same emptiness and character rules as JSON. Technical max file size from `TRANSCRIPT_MAX_FILE_SIZE_MB`. |

Unsupported `Content-Type` values return HTTP 415.

### Success response `200 OK`

```json
{
  "success": true,
  "data": {
    "transcript": "John: I'll fix the authentication bug by Thursday.",
    "source": "text",
    "characterCount": 49,
    "inputValidation": {
      "status": "valid",
      "reason": null
    },
    "analysis": {
      "actions": [
        {
          "summary": "Fix the authentication bug",
          "description": "Investigate and fix the authentication bug.",
          "ownerName": "John",
          "dueDateText": "Thursday",
          "priority": null,
          "status": "confirmed",
          "jiraIssueType": "Bug",
          "missingInformation": [],
          "acceptanceCriteria": [],
          "evidence": {
            "quote": "John: I'll fix the authentication bug by Thursday."
          }
        }
      ],
      "decisions": [],
      "risks": [],
      "openQuestions": []
    },
    "validation": {
      "isValid": true,
      "errors": [],
      "warnings": []
    },
    "usage": {
      "model": "claude-haiku-5-5",
      "inputTokens": 1250,
      "uncachedInputTokens": 1250,
      "outputTokens": 260,
      "thinkingTokens": 40,
      "cacheCreationInputTokens": 0,
      "cacheReadInputTokens": 0,
      "totalInputTokens": 1250,
      "totalTokens": 1510
    },
    "cost": {
      "amount": 0.000255,
      "currency": "USD",
      "isEstimated": true,
      "status": "complete"
    },
    "modelInfo": {
      "analysis": {
        "modelId": "claude-haiku-5-5",
        "effort": "medium",
        "status": "completed"
      }
    }
  }
}
```

| Field | Rules |
| --- | --- |
| `data.transcript` | Canonical transcript string. |
| `data.source` | `"text"` or `"file"`. |
| `data.characterCount` | `data.transcript.length`. |
| `data.analysis` | Always an object with `actions`, `decisions`, `risks`, and `openQuestions` arrays. Every returned decision, risk and open question has a non-empty `relatedActionIds`; outcomes related to no Action are dropped by validation (`UNLINKED_OUTCOME_DROPPED` warning). Each Action always includes `jiraIssueType` (`"Task"` or `"Bug"`, AI-classified; anything else or uncertain becomes `"Task"`) and `acceptanceCriteria` (possibly `[]`). Items with invalid evidence are dropped. Unsupported owner/due/priority values are nulled with warnings. Each Action also carries `assigneeMatch` (`{ status: "matched" | "ambiguous" | "none", accountId, candidates[{accountId, displayName}], ownerName }`), chosen by the analysis AI (it receives the active Jira users as numbered refs and returns `ownerJiraRefs`; the server maps refs to account IDs, `source: "ai"`; all `none` if Jira is unavailable). Jira: `GET /api/integrations/jira/users` and `GET /api/integrations/jira/projects/:projectKey/assignable-users` return `{ users: [{ accountId, displayName }] }`; `POST /api/integrations/jira/issues` items accept `assigneeAccountId` and results may include `warning`. Nested acceptance criteria use `id`, `description`, and `evidence: { quote }`. |
| `data.validation.isValid` | `true` when `errors.length === 0`. |
| `data.validation.errors` | Blocking business-validation issues (for example dropped items with invalid evidence). |
| `data.validation.warnings` | Non-blocking adjustments (owner/deadline/priority cleared, duplicates folded). |
| `data.inputValidation` | The analysis agent's verdict on the input: `status` (`valid` \| `uncertain`, with a `reason` when not `valid`). `invalid` never appears on success responses (it returns `422`). The field is not repeated inside `data.analysis`. |
| `data.usage` | Token totals of the single analysis call. `thinkingTokens` is an informational subset of `outputTokens` (not billed twice). |
| `data.cost` | Estimated USD cost of the call. `amount` is `null` when the call cannot be priced. `status` is `complete`, `incomplete`, or `unavailable` (never invent a `$0` estimate). |
| `data.modelInfo` | Actual model ID / effort / status of the `analysis` agent (`completed` \| `failed` \| `not_started`). Driven by the executed configuration, not hardcoded in the frontend. |

### Error response shape

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message."
  }
}
```

Optional AI usage metadata (when the Claude call returned usable `usage`):

```json
{
  "error": {
    "code": "CLAUDE_TIMEOUT",
    "message": "Claude request timed out. Please try again."
  },
  "usage": {
    "model": "claude-haiku-5-5",
    "inputTokens": 30,
    "uncachedInputTokens": 30,
    "outputTokens": 5,
    "thinkingTokens": 0,
    "cacheCreationInputTokens": 0,
    "cacheReadInputTokens": 0,
    "totalInputTokens": 30,
    "totalTokens": 35
  },
  "cost": {
    "amount": 0.00001,
    "currency": "USD",
    "isEstimated": true,
    "status": "complete"
  },
  "modelInfo": {
    "analysis": {
      "modelId": "claude-haiku-5-5",
      "effort": "medium",
      "status": "failed"
    }
  }
}
```

`TRANSCRIPT_NOT_CONVERSATION` (`422`) additionally carries the agent's verdict and empty outcome arrays:

```json
{
  "error": {
    "code": "TRANSCRIPT_NOT_CONVERSATION",
    "message": "The provided text does not appear to be a valid conversation or meeting transcript. Please provide a transcript containing meaningful dialogue."
  },
  "inputValidation": { "status": "invalid", "reason": "Random keyboard characters." },
  "analysis": { "actions": [], "decisions": [], "risks": [], "openQuestions": [] },
  "usage": { "model": "claude-haiku-5-5", "inputTokens": 40, "outputTokens": 8 },
  "cost": { "amount": 0.00001, "currency": "USD", "isEstimated": true, "status": "complete" },
  "modelInfo": { "analysis": { "modelId": "claude-haiku-5-5", "effort": "medium", "status": "completed" } }
}
```

| Rule | Behavior |
| --- | --- |
| Always | `error.code` + `error.message` and the existing HTTP status. |
| `TRANSCRIPT_NOT_CONVERSATION` | `inputValidation` (`status: "invalid"` + `reason`), empty `analysis` arrays, the call's `usage` / `cost`; `modelInfo.analysis.status` is `completed`. Outcomes the model may have returned are discarded. |
| Analysis failure | `usage` included only when Anthropic returned a usable usage object (e.g. refusal / max_tokens / null parse). `modelInfo.analysis.status` is `failed`. |
| Timeout / connection / auth with no response body | No `usage` / `cost`; never invent tokens. |
| Deterministic input errors (empty text, character limit, non-`.txt`, file size, invalid UTF-8) | `400` / `413` / `415` with `error` only; Claude is never called. |
| Unavailable estimate | `cost.amount` is `null` with `status` `incomplete` or `unavailable` — never a fabricated `$0`. |
| Failed analysis | No `analysis` / `data` payload. |

| Code | Typical status |
| --- | --- |
| `VALIDATION_ERROR` | 400 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 |
| `PAYLOAD_TOO_LARGE` | 413 |
| `CLAUDE_CONTEXT_LENGTH` | 413 (only when the Token Counting API shows input + reserved output exceeds the model context window; the message reports the actual counts and limit) |
| `TRANSCRIPT_NOT_CONVERSATION` | 422 |
| `CLAUDE_REFUSAL` | 422 |
| `CLAUDE_MAX_TOKENS` | 422 |
| `CLAUDE_API_ERROR` | 429 / 502 |
| `CLAUDE_TIMEOUT` | 504 |
| `CLAUDE_CONNECTION_ERROR` | 502 |
| `CLAUDE_PARSE_ERROR` | 502 |
| `CLAUDE_AUTH_ERROR` | 500 |
| `CLAUDE_ANALYSIS_ERROR` | 500 |
| `NOT_FOUND` | 404 |
| `INTERNAL_ERROR` | 500 |
