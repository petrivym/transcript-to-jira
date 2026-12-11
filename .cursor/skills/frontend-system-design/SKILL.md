---
name: frontend-system-design
description: Senior Frontend and Full-Stack System Design methodology using the RADIO framework (Requirements, Architecture, Data Model, Interface Contracts, Optimizations). Covers client-server topology, state taxonomy, optimistic UI, batch orchestration, caching, resilience, and scalability. Use when architecting features, designing end-to-end workflows, planning data flows, or evaluating technical trade-offs.
---

# Frontend & Full-Stack System Design (RADIO Framework)

Approach every complex feature or architectural decision using the **RADIO System Design Framework**: **R**equirements, **A**rchitecture, **D**ata Model, **I**nterface Contracts, and **O**ptimizations.

---

## 1. Requirements & Scope Clarification (R)

Before writing code for a multi-component workflow (e.g., parsing meeting transcripts and exporting issues to Jira), define:
- **Functional Scope**: Core user journey (Upload/Paste → Parse & Extract → Review & Edit Inline → Batch Export to Jira → Confirmation/Audit).
- **Non-Functional Constraints**:
  - **Responsiveness**: UI interactions must respond within `<100ms`; heavy parsing must not block the main thread.
  - **Reliability**: Partial failure recovery (e.g., if 8 of 10 Jira tickets succeed and 2 fail, show per-item status and allow retrying only failed items).
  - **Accessibility & Theme Parity**: Full keyboard navigation, WCAG 2.1 AA compliance, and dark/light theme support via `@eleks-ui/theme`.
  - **Security**: Zero client-side exposure of API credentials; sanitize untrusted transcript inputs.

---

## 2. Client-Server & Module Architecture (A)

```text
┌───────────────────────────────────────────────────────────────────┐
│                   React 19 + ELEKS UI Client                      │
│  ┌─────────────────┐   ┌──────────────────┐   ┌────────────────┐  │
│  │ Presentation UI │──▶│ Headless Hooks & │──▶│ Domain Client  │  │
│  │ (@eleks-ui/*)   │◀──│ State Machines   │◀──│ Services (TS)  │  │
│  └─────────────────┘   └──────────────────┘   └───────┬────────┘  │
└───────────────────────────────────────────────────────┼───────────┘
                                                        │ HTTPS / JSON / SSE
┌───────────────────────────────────────────────────────▼───────────┐
│                     Express.js BFF / API Layer                    │
│  [Auth & Rate Limit] ──▶ [Schema Validation] ──▶ [Proxy Services] │
└───────────────────────────────────┬───────────────────┬───────────┘
                                    │                   │
                         ┌──────────▼─────┐   ┌─────────▼────────┐
                         │ LLM / Parser   │   │ Jira Cloud REST  │
                         │ Engine         │   │ API v3           │
                         └────────────────┘   └──────────────────┘
```

### State Taxonomy (Single Source of Truth)
Categorize every piece of state into exactly one layer so state is never duplicated:

| State Category | Examples | Recommended Ownership |
|---|---|---|
| **Server / Async State** | Parsed tickets from API, Jira projects/issue types, export job status | Discriminated union (`AsyncState<T>`) or dedicated query cache |
| **Draft / Form State** | User edits to extracted ticket summary, priority, assignee before export | Feature-level reducer or headless hook (`useTicketDrafts`) |
| **Ephemeral UI State** | Active tab, open confirmation dialog, selected filter chip | Local component `useState` or `useControllableState` |
| **URL / Navigation State** | Selected project key, active step, search filter | URL search params (`URLSearchParams`) for shareability |
| **Derived State** | Filtered ticket list, selected ticket count, validation errors, `canExport` | Computed synchronously during render (never in `useEffect`) |

---

## 3. Data Model & Domain Invariants (D)

Design immutable domain models using discriminated unions and `as const` enums:

```ts
export const ExportItemStatus = {
  Pending: 'pending',
  Exporting: 'exporting',
  Exported: 'exported',
  Failed: 'failed',
} as const;

export type ExportItemStatus = (typeof ExportItemStatus)[keyof typeof ExportItemStatus];

export interface JiraTicketDraft {
  readonly id: string;
  readonly summary: string;
  readonly description: string;
  readonly issueType: 'Story' | 'Task' | 'Bug';
  readonly priority: 'low' | 'medium' | 'high' | 'critical';
  readonly selected: boolean;
  readonly exportState:
    | { readonly status: 'pending' }
    | { readonly status: 'exporting' }
    | { readonly status: 'exported'; readonly jiraKey: string; readonly browseUrl: string }
    | { readonly status: 'failed'; readonly errorMessage: string };
}
```

---

## 4. Interface & API Design Contracts (I)

1. **Idempotency**: Include an `idempotencyKey` (e.g., deterministic hash of `transcriptId + draftId`) when creating Jira issues so retries never create duplicate tickets.
2. **Cancellation**: Every async service function must accept `{ signal?: AbortSignal }` so stale requests abort cleanly on unmount or re-trigger.
3. **Batch Operations with Partial Success**:
   - Design batch endpoints (`POST /api/jira/issues/batch`) to return per-item results (`results: readonly BatchItemResult[]`) rather than failing the entire batch on a single item error.

---

## 5. Optimizations, Resilience & Observability (O)

- **Code Splitting & Bundle Hygiene**: Lazy-load heavy secondary views or dialogs (`React.lazy` + `<Suspense fallback={<Skeleton ... />}>`).
- **Main-Thread Protection**: Debounce search/filter inputs (`250ms–300ms`) and offload CPU-intensive client-side parsing of large transcripts (`>1MB`) to a Web Worker.
- **Draft Persistence**: Persist unsaved transcript/ticket drafts to `sessionStorage` or `localStorage` with schema validation so accidental tab refreshes do not lose user edits.
- **Error Boundaries**: Wrap independent feature regions in React Error Boundaries that render ELEKS UI's `<ErrorState>` with a non-destructive recovery action.
