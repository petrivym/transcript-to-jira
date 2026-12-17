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

Accept a meeting transcript, normalize it, pre-validate with Claude Haiku (`CLAUDE_PREVALIDATION_MODEL`, default `claude-haiku-5-5`), analyze with the main Claude model (`CLAUDE_MODEL`, default `claude-haiku-5-5` with `CLAUDE_ANALYSIS_EFFORT=medium` adaptive thinking) Structured Outputs when pre-validation is `valid` or `uncertain`, and return a multi-category meeting analysis plus validation, usage/cost, and `modelInfo` metadata.

If pre-validation returns `invalid`, the main analysis model is **not** called and the API responds with HTTP `422` `TRANSCRIPT_NOT_CONVERSATION` (see errors below). Haiku `usage` / `cost` are still returned alongside the error.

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
    "preValidation": {
      "status": "valid",
      "reason": null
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
    "usageBreakdown": {
      "preValidation": {
        "model": "claude-haiku-5-5",
        "inputTokens": 50,
        "uncachedInputTokens": 50,
        "outputTokens": 10,
        "thinkingTokens": 0,
        "cacheCreationInputTokens": 0,
        "cacheReadInputTokens": 0,
        "totalInputTokens": 50,
        "totalTokens": 60
      },
      "analysis": {
        "model": "claude-haiku-5-5",
        "inputTokens": 1200,
        "uncachedInputTokens": 1200,
        "outputTokens": 250,
        "thinkingTokens": 40,
        "cacheCreationInputTokens": 0,
        "cacheReadInputTokens": 0,
        "totalInputTokens": 1200,
        "totalTokens": 1450
      }
    },
    "costBreakdown": {
      "preValidation": {
        "amount": 0.00001,
        "currency": "USD",
        "isEstimated": true,
        "status": "complete"
      },
      "analysis": {
        "amount": 0.000245,
        "currency": "USD",
        "isEstimated": true,
        "status": "complete"
      }
    },
    "modelInfo": {
      "preValidation": {
        "modelId": "claude-haiku-5-5",
        "status": "completed"
      },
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
| `data.analysis` | Always an object with `actions`, `decisions`, `risks`, and `openQuestions` arrays. Each Action always includes `jiraIssueType` (`"Task"` or `"Bug"`, AI-classified; anything else or uncertain becomes `"Task"`) and `acceptanceCriteria` (possibly `[]`). Items with invalid evidence are dropped. Unsupported owner/due/priority values are nulled with warnings. Each Action also carries `assigneeMatch` (`{ status: "matched" | "ambiguous" | "none", accountId, candidates[{accountId, displayName}], ownerName }`), chosen by the analysis AI (it receives the active Jira users as numbered refs and returns `ownerJiraRefs`; the server maps refs to account IDs, `source: "ai"`; all `none` if Jira is unavailable). Jira: `GET /api/integrations/jira/users` and `GET /api/integrations/jira/projects/:projectKey/assignable-users` return `{ users: [{ accountId, displayName }] }`; `POST /api/integrations/jira/issues` items accept `assigneeAccountId` and results may include `warning`. Nested acceptance criteria use `id`, `description`, and `evidence: { quote }`. |
| `data.validation.isValid` | `true` when `errors.length === 0`. |
| `data.validation.errors` | Blocking business-validation issues (for example dropped items with invalid evidence). |
| `data.validation.warnings` | Non-blocking adjustments (owner/deadline/priority cleared, duplicates folded). |
| `data.preValidation` | Haiku gate result (`valid` \| `uncertain` and optional `reason`). `invalid` never appears on success responses. |
| `data.usage` | **Combined** pre-validation + analysis token totals. `model` remains the main analysis model for backward compatibility. `thinkingTokens` is an informational subset of `outputTokens` (not billed twice). |
| `data.cost` | Combined estimated USD cost. `amount` is `null` when either stage cannot be priced. `status` is `complete`, `incomplete`, or `unavailable` (never invent a `$0` estimate). |
| `data.usageBreakdown` | Per-stage usage (`preValidation`, `analysis`). |
| `data.costBreakdown` | Per-stage cost estimates (each rounded for display; combined `data.cost` is summed then rounded once). |
| `data.modelInfo` | Actual model IDs / effort / stage status for pre-validation and analysis (`completed` \| `failed` \| `not_started`). Driven by the executed configuration, not hardcoded in the frontend. |

### Error response shape

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message."
  }
}
```

Optional AI usage metadata (when at least one Claude stage returned usable `usage`):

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
  "usageBreakdown": {
    "preValidation": { "model": "claude-haiku-5-5", "inputTokens": 30 },
    "analysis": null
  },
  "costBreakdown": {
    "preValidation": { "amount": 0.00001, "currency": "USD", "status": "complete" },
    "analysis": null
  },
  "modelInfo": {
    "preValidation": {
      "modelId": "claude-haiku-5-5",
      "status": "completed"
    },
    "analysis": {
      "modelId": "claude-haiku-5-5",
      "effort": "medium",
      "status": "not_started"
    }
  },
  "preValidation": {
    "status": "valid",
    "reason": null
  }
}
```

| Rule | Behavior |
| --- | --- |
| Always | `error.code` + `error.message` and the existing HTTP status. |
| `TRANSCRIPT_NOT_CONVERSATION` | Haiku-only `usage` / `cost` / `preValidation`; `usageBreakdown.analysis` is `null`; `modelInfo.analysis.status` is `not_started`. |
| Main analysis failure after pre-validation | Pre-validation usage preserved; analysis usage included only when Anthropic returned a usable usage object (e.g. refusal / max_tokens / null parse). `modelInfo.analysis.status` is `failed`. |
| Timeout / connection / auth with no response body | Pre-validation usage only when that stage already completed; never invent analysis tokens. |
| Unavailable estimate | `cost.amount` is `null` with `status` `incomplete` or `unavailable` — never a fabricated `$0`. |
| Failed analysis | No `analysis` / `data` payload. |

| Code | Typical status |
| --- | --- |
| `VALIDATION_ERROR` | 400 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 |
| `PAYLOAD_TOO_LARGE` | 413 |
| `CLAUDE_CONTEXT_LENGTH` | 413 |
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
