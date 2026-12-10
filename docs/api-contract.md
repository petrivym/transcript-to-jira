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

Accept and normalize a meeting transcript for later Claude analysis.

Claude integration is **not** implemented in this endpoint. A successful response means input processing only.

### JSON request (`application/json`)

```json
{
  "transcript": "Discussed project deadlines and responsibilities."
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `transcript` | `string` | Required. Must not be empty or whitespace-only. Maximum **300 characters**. Content is otherwise left unchanged (no trim of the stored value). |

### Multipart request (`multipart/form-data`)

| Field | Type | Rules |
| --- | --- | --- |
| `file` | file | Exactly one file. Extension must be `.txt` (case-insensitive). UTF-8 text; BOM is stripped if present. Same emptiness and 300-character rules as JSON. Technical max file size: 16 KiB. |

Unsupported `Content-Type` values return HTTP 415.

### Success response `200 OK`

```json
{
  "success": true,
  "data": {
    "transcript": "Discussed project deadlines and responsibilities.",
    "source": "text",
    "characterCount": 54
  }
}
```

| Field | Rules |
| --- | --- |
| `data.transcript` | Canonical transcript string (same for text and file inputs with the same content). |
| `data.source` | `"text"` or `"file"`. |
| `data.characterCount` | `data.transcript.length`. |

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
| `NOT_FOUND` | 404 |
| `INTERNAL_ERROR` | 500 |

## Future Claude analysis response

When Claude analysis is implemented, the analysis payload is expected to follow:

```json
{
  "schemaVersion": "1.0",
  "actions": [
    {
      "description": "Investigate the login issue",
      "owner": "John",
      "due": "Friday",
      "evidence": {
        "quote": "I will investigate the login issue."
      }
    }
  ],
  "decisions": [],
  "risks": [],
  "openQuestions": []
}
```

#### Rules

- `schemaVersion` is a string (currently `"1.0"`).
- `actions`, `decisions`, `risks`, and `openQuestions` MUST always be present as arrays.
- Empty categories MUST return empty arrays (`[]`), never omit the field.
- For each extracted outcome:
  - `description` is required.
  - `owner` may be a string or `null`.
  - `due` may be a string or `null`.
  - `evidence` is required and MUST include `quote` (source text from the transcript).
- Do not add extra top-level response fields without an explicit contract update.
