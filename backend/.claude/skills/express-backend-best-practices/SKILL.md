---
name: express-backend-best-practices
description: Apply when creating, modifying, reviewing, or debugging Node.js and Express backend code. Covers Express routing, middleware, request validation, error handling, API design, security, performance, configuration, and external API integrations. Follow the existing JavaScript ES Modules architecture.
---

# Express Backend Best Practices

## 1. Purpose

Apply production-oriented Node.js and Express best practices when working with the backend.

The goal is to maintain secure, reliable, readable, and maintainable REST APIs without introducing unnecessary complexity.

## 2. Project Context

This project uses:

- Node.js
- Express
- JavaScript ES Modules
- Zod for request and response validation
- Anthropic SDK for Claude API integration

Important constraints:

- Use JavaScript, not TypeScript.
- Use ES Modules (`import` / `export`).
- Follow the existing project architecture.
- Respect existing Cursor Rules and project-specific conventions.
- Reuse existing dependencies and utilities.
- Do not introduce new frameworks or architectural patterns without a clear requirement.

## 3. Mandatory Workflow

Before implementing backend changes:

1. Inspect the existing backend structure.
2. Check the installed Node.js and Express versions (repo standard is Node 26 — see root `.nvmrc`).
3. Inspect the existing route and middleware configuration.
4. Identify existing validation and error-handling utilities.
5. Check the existing environment configuration.
6. Review relevant package documentation when using external dependencies.
7. Apply the smallest appropriate change.

Never assume that a pattern supported by one Express version is automatically supported by another.

## 4. JavaScript and Node.js Standards

- Use modern JavaScript syntax.
- Use ES Modules consistently.
- Prefer `async` / `await` for asynchronous operations.
- Prefer named exports when consistent with the existing codebase.
- Follow the project's existing naming conventions.
- Keep functions focused on a single responsibility.
- Avoid deeply nested conditionals.
- Handle rejected promises explicitly according to the installed Express version.
- Avoid synchronous filesystem and other blocking operations inside request handlers.
- Do not introduce TypeScript or change the module system.

## 5. Express Application Architecture

Keep the existing architecture pragmatic.

Separate responsibilities where appropriate:

- Routes define endpoints and connect middleware and handlers.
- Controllers handle HTTP request and response coordination.
- Services contain application and business logic.
- Validators define input and output contracts.
- Middleware handles cross-cutting request processing.
- Configuration modules centralize application configuration.
- Utilities contain reusable functionality.

These are responsibility guidelines, not mandatory folders.

Do not introduce a new layer or create files merely to follow a theoretical architecture.

Keep route handlers small and focused.

Avoid:

- Business logic inside route declarations.
- Duplicated validation logic.
- Circular dependencies.
- Unnecessary abstractions.
- Large modules with unrelated responsibilities.
- Importing a module through its own barrel file.

## 6. Request Validation with Zod

Treat every external request as untrusted input.

Use Zod to validate:

- Request body.
- Route parameters.
- Query parameters.
- Uploaded file metadata where applicable.

Requirements:

- Reuse existing schemas where possible.
- Keep schemas separate from route handlers.
- Use `safeParse()` when validation errors need to be handled explicitly.
- Return consistent validation errors.
- Never assume frontend validation is sufficient.
- Validate file size and allowed file types.
- Avoid accepting unexpected properties when strict validation is required.

Do not silently transform or discard meaningful user input.

Keep business validation separate from structural schema validation.

## 7. Middleware Best Practices

Use middleware for cross-cutting concerns.

Examples include:

- Security headers.
- CORS.
- Request parsing.
- Request validation.
- Authentication and authorization when required.
- Rate limiting.
- Logging.
- Error handling.

Follow a deliberate middleware execution order.

General ordering:

1. Security and application-wide middleware.
2. Request parsing and size limits.
3. Request logging and request context.
4. Application routes.
5. Not-found handler.
6. Centralized error handler.

Adapt this order to the existing application.

Important:

- Middleware must call `next()` when execution should continue.
- Stop processing after sending a response.
- Do not execute subsequent handlers after a completed response.
- Do not duplicate middleware responsibilities.

## 8. Error Handling

Implement centralized and consistent error handling.

Requirements:

- Handle expected application errors explicitly.
- Propagate unexpected errors to the centralized error handler.
- Return appropriate HTTP status codes.
- Keep client-facing error responses consistent.
- Never expose stack traces or sensitive implementation details in production.
- Log sufficient diagnostic context without logging secrets or sensitive user content.

Use the correct asynchronous error-handling approach for the installed Express version:

- Express 5 automatically forwards rejected promises from async route handlers to error middleware.
- Express 4 requires explicit error forwarding, such as `try/catch` with `next(error)` or an established async wrapper.

Do not add redundant async wrappers to Express 5 handlers without a specific reason.

The final error-handling middleware must use the Express error-handler signature:

`(err, req, res, next)`

Handle cases where response headers have already been sent.

Never swallow errors silently.

## 9. API Design

Maintain predictable REST API behavior.

Requirements:

- Use appropriate HTTP methods and status codes.
- Keep endpoint responsibilities focused.
- Maintain consistent response structures.
- Validate all incoming data.
- Return clear and actionable error messages.
- Avoid exposing internal service implementation details.
- Preserve backward compatibility when modifying existing API contracts.
- Keep external API DTOs separate from internal application models when appropriate.

Do not introduce a new response envelope if the project already has an established one.

## 10. Security Best Practices

Apply relevant Express production security practices.

### Input and request security

- Never trust user-provided input.
- Validate request bodies, parameters, and query values.
- Apply appropriate request body size limits.
- Restrict uploaded file types and sizes.
- Avoid unsafe filesystem operations using user-provided paths.
- Avoid unsafe redirects using unvalidated URLs.

### HTTP security

- Use Helmet where appropriate.
- Configure CORS using explicit allowed origins.
- Avoid exposing unnecessary server information.
- Use HTTPS in production.
- Configure cookies securely if cookies are used.
- Configure `trust proxy` only when the application is deployed behind a trusted proxy.

### API protection

- Apply rate limiting to public or expensive endpoints.
- Protect endpoints that trigger paid external API calls.
- Use appropriate timeouts.
- Avoid uncontrolled retries.
- Validate authorization before accessing protected resources.

### Secrets and configuration

- Store secrets in environment variables or a secure secret manager.
- Never hardcode API keys, passwords, or tokens.
- Never commit real `.env` files.
- Keep `.env.example` free of real credentials.
- Validate required environment variables during application startup.
- Never send server-side secrets to the frontend.

## 11. External API Integration

When integrating external services such as Anthropic:

- Initialize reusable SDK clients once.
- Keep external API calls inside appropriate service modules.
- Use asynchronous operations.
- Configure reasonable request timeouts.
- Handle network failures and provider errors.
- Validate external responses before using them.
- Map provider-specific errors to application-level errors.
- Avoid exposing raw provider errors to clients.
- Do not blindly retry paid operations because retries may create additional costs.
- Avoid logging API credentials, full transcripts, or sensitive payloads.

Keep external service integration separate from Express request handling.

## 12. Logging and Monitoring

Use the project's existing logging solution.

Prefer structured logging where appropriate.

Capture useful information such as:

- Request ID.
- HTTP method.
- Route.
- Response status.
- Request duration.
- Error category.
- External API operation outcome.

Never log:

- API keys.
- Access tokens.
- Passwords.
- Full meeting transcripts.
- Sensitive user data.

Avoid relying on `console.log()` as the application's permanent production logging strategy.

## 13. Performance and Reliability

- Avoid synchronous operations in request handlers.
- Avoid blocking the Node.js event loop.
- Use asynchronous I/O.
- Avoid unnecessary repeated computations.
- Use reasonable request and upstream API timeouts.
- Handle external service failures gracefully.
- Avoid uncontrolled concurrency.
- Use graceful shutdown when application lifecycle requires it.
- Add health checks when useful for deployment and monitoring.
- Use compression when appropriate and not already handled by infrastructure.

Do not introduce caching, queues, databases, or additional infrastructure without a concrete requirement.

## 14. Dependency Management

- Prefer existing dependencies.
- Add a new package only when it provides clear value.
- Check compatibility with the installed Node.js and Express versions.
- Avoid deprecated packages.
- Avoid unnecessary dependency duplication.
- Review security advisories and dependency vulnerabilities.
- Do not use `--force` or `--legacy-peer-deps` to hide dependency conflicts without investigation.

## 15. Code Quality

When modifying code:

- Keep implementations simple and readable.
- Avoid duplication.
- Use meaningful variable and function names.
- Handle edge cases explicitly.
- Avoid unnecessary defensive code that duplicates established validation.
- Keep side effects clear.
- Keep configuration centralized.
- Follow existing ESLint and formatting rules.

Prefer a clear, maintainable implementation over unnecessary design patterns.

## 16. Testing and Verification

Follow existing project testing conventions.

When tests are requested or required by the task:

- Test business behavior rather than internal implementation details.
- Test validation failures.
- Test asynchronous error handling.
- Test external API failure scenarios using mocks.
- Test important edge cases.
- Avoid tests that duplicate framework functionality.

Run available lint, build, and validation commands after changes.

Never claim that a check passed if it was not executed successfully.

## 17. Scope and Decision Rules

Before introducing a new pattern or dependency:

1. Check whether the project already has a solution.
2. Determine whether the change solves a real problem.
3. Prefer the least complex appropriate implementation.
4. Preserve established project conventions.

Do not:

- Rewrite the backend architecture unnecessarily.
- Convert JavaScript to TypeScript.
- Introduce databases or authentication without requirements.
- Add unnecessary abstractions.
- Replace existing libraries without justification.
- Modify unrelated code.

## 18. Official References

Use current official documentation when implementing or reviewing Express functionality:

- Express Security Best Practices:
  https://expressjs.com/en/advanced/best-practice-security/

- Express Performance and Reliability:
  https://expressjs.com/en/advanced/best-practice-performance/

- Express Error Handling:
  https://expressjs.com/en/guide/error-handling.html

- Express API Reference:
  https://expressjs.com/en/api.html

- Node.js Documentation:
  https://nodejs.org/docs/latest/api/

Always check the documentation for the installed major version before applying version-specific behavior.
