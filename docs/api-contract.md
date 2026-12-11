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

Accept a meeting transcript, normalize it, analyze it with Claude Structured Outputs, and return a multi-category meeting analysis plus validation and usage metadata.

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
          "missingInformation": [],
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
      "model": "claude-sonnet-5-5",
      "inputTokens": 1200,
      "uncachedInputTokens": 1200,
      "outputTokens": 250,
      "cacheCreationInputTokens": 0,
      "cacheReadInputTokens": 0,
      "totalInputTokens": 1200,
      "totalTokens": 1450
    },
    "cost": {
      "amount": 0.0049,
      "currency": "USD",
      "isEstimated": true
    }
  }
}
```

| Field | Rules |
| --- | --- |
| `data.transcript` | Canonical transcript string. |
| `data.source` | `"text"` or `"file"`. |
| `data.characterCount` | `data.transcript.length`. |
| `data.analysis` | Always an object with `actions`, `decisions`, `risks`, and `openQuestions` arrays. Items with invalid evidence are dropped. Unsupported owner/due/priority values are nulled with warnings. |
| `data.validation.isValid` | `true` when `errors.length === 0`. |
| `data.validation.errors` | Blocking business-validation issues (for example dropped items with invalid evidence). |
| `data.validation.warnings` | Non-blocking adjustments (owner/deadline/priority cleared, duplicates folded). |
| `data.usage` | Token usage from Claude `response.usage`. `inputTokens`/`totalInputTokens` include uncached + cache creation + cache read tokens. |
| `data.cost` | Estimated USD cost from configured model pricing. `amount` is `null` when pricing is unavailable or cache breakdown is unreliable. |

### Error response shape

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message."
  }
}
```

| Code | Typical status |
| --- | --- |
| `VALIDATION_ERROR` | 400 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 |
| `PAYLOAD_TOO_LARGE` | 413 |
| `CLAUDE_CONTEXT_LENGTH` | 413 |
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
