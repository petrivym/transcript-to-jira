---
name: expressjs-backend-bff
description: Senior Express.js and TypeScript Backend-for-Frontend (BFF) engineering standards. Covers layered Express 5 architecture, Zod schema validation, RFC 7807 error handling, security hardening (Helmet, CORS, rate limiting, secret isolation), SSE streaming, and third-party API proxying (Jira REST API, LLM providers). Use when building, reviewing, or integrating Express.js servers, API routes, middleware, or backend services.
---

# Express.js & Backend-for-Frontend (BFF) Engineering

Operate as a **Senior Full-Stack / Frontend-Focused Engineer** when designing and implementing **Express.js (v5+)** + **TypeScript** APIs and Backend-for-Frontend (BFF) layers. Ensure strict type safety, zero secret leakage to the browser, resilient upstream integrations, and predictable API contracts.

---

## 1. Layered BFF Architecture

Separate HTTP transport concerns from business logic and third-party API integrations:

```text
server/
├── src/
│   ├── config/            # Validated env config (fail-fast on startup)
│   ├── routes/            # Express Router definitions (HTTP verb + path + middleware chain)
│   ├── controllers/       # HTTP request extraction & response formatting only
│   ├── services/          # Pure business logic & upstream clients (Jira API, LLM parser)
│   ├── middleware/        # Auth, validation, error handler, rate limiter, request logger
│   ├── schemas/           # Shared Zod/validation schemas & inferred TypeScript DTOs
│   ├── errors/            # Domain error classes (AppError) & HTTP status mapping
│   └── app.ts             # Express app factory (testable without binding a port)
└── index.ts               # Server entry point + graceful shutdown (SIGTERM/SIGINT)
```

### Architectural Rules
- **Controllers are thin**: Extract `req.body` / `req.params` / `req.query` (already validated by middleware), invoke a service, and return a typed JSON response.
- **Services are transport-agnostic**: Never pass Express `Request` or `Response` objects into service functions.
- **Compiler compatibility**: Respect `verbatimModuleSyntax: true` (`import type { Request, Response, NextFunction } from 'express'`) and `erasableSyntaxOnly: true` (use `as const` objects instead of `enum`).

---

## 2. Type-Safe Request Validation & Contracts

Never trust `req.body`, `req.query`, or `req.params`. Validate every incoming request at the middleware boundary before reaching controllers:

```ts
import type { Request, Response, NextFunction, RequestHandler } from 'express';

export interface ApiSuccessResponse<TData> {
  readonly ok: true;
  readonly data: TData;
  readonly requestId: string;
}

export interface ApiErrorResponse {
  readonly ok: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: unknown;
  };
  readonly requestId: string;
}

export function validateBody<T>(
  validator: (payload: unknown) => T,
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = validator(req.body);
      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}
```

---

## 3. Centralized Error Handling

Use a structured `AppError` hierarchy and a single terminal error-handling middleware so stack traces and upstream secrets never leak to the client:

```ts
import type { Request, Response, NextFunction } from 'express';

export const ErrorCode = {
  ValidationFailed: 'VALIDATION_FAILED',
  Unauthorized: 'UNAUTHORIZED',
  UpstreamJiraError: 'UPSTREAM_JIRA_ERROR',
  RateLimitExceeded: 'RATE_LIMIT_EXCEEDED',
  InternalError: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = String(req.headers['x-request-id'] ?? 'unknown');

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
      requestId,
    });
    return;
  }

  // Log unexpected error internally, return sanitized 500 to client
  console.error(`[${requestId}] Unhandled error:`, err);
  res.status(500).json({
    ok: false,
    error: {
      code: ErrorCode.InternalError,
      message: 'An unexpected server error occurred.',
    },
    requestId,
  });
}
```

---

## 4. Security, Proxy & Resilience Best Practices

1. **Secret Isolation (BFF Pattern)**:
   - Store Jira API tokens, OAuth client secrets, and LLM API keys exclusively in server-side `.env` variables (never prefixed with `VITE_`).
   - Validate required environment variables at server boot; fail immediately if any secret is missing.
2. **HTTP Hardening**:
   - Enable `helmet()` for secure HTTP headers.
   - Configure explicit `cors({ origin: allowedOrigins, credentials: true })` matching the Vite dev server (`http://localhost:5173`) or production domain.
   - Enforce payload size limits (`express.json({ limit: '1mb' })`) to prevent memory exhaustion on large transcripts.
   - Apply rate limiting (`express-rate-limit`) on expensive AI parsing and Jira export endpoints.
3. **Resilient Upstream Calls (Jira / LLM)**:
   - Always pass an `AbortSignal.timeout(15_000)` to upstream `fetch` calls.
   - Forward client cancellation (`req.on('close', () => abortController.abort())`) to stop expensive upstream work when the user cancels or navigates away.
   - Use **Server-Sent Events (SSE)** (`Content-Type: text/event-stream`) when streaming long transcript analysis or multi-ticket batch progress to the React frontend.
4. **Graceful Shutdown**:
   - Handle `SIGTERM` and `SIGINT` by closing the HTTP server (`server.close()`) and draining in-flight requests before exiting.
