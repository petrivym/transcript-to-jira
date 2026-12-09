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

Analyze a meeting transcript and extract structured outcomes.

### Request

```json
{
  "transcript": "John: I will investigate the login issue..."
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `transcript` | `string` | Required. Must not be empty or whitespace-only. Content is otherwise left unchanged. No 300-word backend limit (that limit is frontend-only for manual entry). |

### Current behavior

Claude integration is not implemented yet. A valid request returns:

**`501 Not Implemented`**

```json
{
  "error": {
    "code": "NOT_IMPLEMENTED",
    "message": "Meeting analysis is not implemented yet."
  }
}
```

### Future success response `200 OK`

When analysis is implemented, the response MUST match this contract:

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

### Validation errors `400 Bad Request`

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Transcript is required."
  }
}
```

### Error response shape

All error responses use:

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
| `NOT_FOUND` | 404 |
| `NOT_IMPLEMENTED` | 501 |
| `INTERNAL_ERROR` | 500 |
