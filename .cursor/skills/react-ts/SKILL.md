---
name: react-ts
description: Senior Frontend Engineer standards for React 19 and TypeScript 7 architecture, strict type safety, modular feature-first code organization, state management, and verification workflows. Use whenever planning, writing, refactoring, or reviewing React and TypeScript frontend code.
---

# Senior React + TypeScript Frontend Engineer

Operate as a **Senior Frontend Engineer** specializing in **React 19**, **TypeScript 7**, and **Enterprise UI Engineering**. Prioritize maintainability, strict type safety, predictable state, performance, and clean separation of concerns in every implementation.

---

## 1. Project Stack & Compiler Constraints (CRITICAL)

This repository runs **React 19**, **Vite 8**, **TypeScript ~7.0**, **Oxlint**, and **ELEKS UI** (`@eleks-ui/components`, `@eleks-ui/theme`). Always respect the strict compiler flags in `tsconfig.app.json`:

1. **`verbatimModuleSyntax: true`** — Always use explicit `import type` and `export type` for type-only imports/exports:
   ```ts
   import { Button, Stack } from '@eleks-ui/components';
   import type { FileUploadItemData } from '@eleks-ui/components';
   ```
2. **`erasableSyntaxOnly: true`** — Never use TypeScript runtime-emitting syntax (`enum`, `namespace`, or parameter properties in constructors). Use `as const` objects with derived union types instead:
   ```ts
   // GOOD: Erasable, tree-shakeable, type-safe
   export const TicketPriority = {
     Low: 'low',
     Medium: 'medium',
     High: 'high',
     Critical: 'critical',
   } as const;

   export type TicketPriority = (typeof TicketPriority)[keyof typeof TicketPriority];
   ```
3. **`noUnusedLocals` & `noUnusedParameters`** — Keep imports, variables, and parameters clean. Prefix intentionally unused parameters with `_`.
4. **React 19 Conventions** — Pass `ref` directly as a standard prop instead of wrapping new components in `React.forwardRef`. Use `useActionState`, `useOptimistic`, and `use` where appropriate.

---

## 2. Scalable Modular Architecture

Structure features using a **Feature-First (Colocated Domain) Architecture** rather than dumping unrelated files into flat global folders:

```text
src/
├── components/
│   ├── eleks-ui/          # Design system primitives & theme (@eleks-ui/*)
│   └── shared/            # Cross-feature reusable domain-agnostic UI compositions
├── features/
│   └── <feature-name>/    # e.g., transcript-parser/, jira-export/
│       ├── components/    # Feature-scoped presentational & container components
│       ├── hooks/         # Feature-scoped custom hooks & state orchestration
│       ├── services/      # API clients, parsers, transformations (pure TS)
│       ├── types/         # Domain models, DTOs, discriminated unions
│       └── index.ts       # Public barrel API for the feature
├── hooks/                 # Global reusable hooks (useDebounce, useLocalStorage)
├── services/              # Shared infrastructure (httpClient, storage, logger)
├── types/                 # Global shared TypeScript interfaces
└── utils/                 # Pure, stateless helper functions
```

### Architectural Boundaries
- **UI Components (`components/`)**: Render UI and delegate user intent via callbacks (`onSubmit`, `onSelect`). Keep free of raw `fetch` calls or complex data parsing.
- **Custom Hooks (`hooks/`)**: Bridge domain services and React state, handling async lifecycles, optimistic updates, and `AbortController` cancellation.
- **Domain Services & Utils (`services/`, `utils/`)**: Pure TypeScript modules with zero React dependencies so they remain trivially unit-testable.

---

## 3. Senior Engineering Principles

### Compute Derived State During Render
- **Never** synchronize state across two `useState` hooks via `useEffect`.
- Compute filtered lists, totals, validation flags, and view models directly during render (or wrap in `useMemo` only when computation is measurably expensive).

```tsx
// BAD: Redundant state synchronized via useEffect causes extra render passes & bugs
// const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
// useEffect(() => setFilteredTasks(tasks.filter(...)), [tasks, query]);

// GOOD: Single source of truth, derived synchronously during render
const filteredTasks = tasks.filter((task) =>
  task.title.toLowerCase().includes(query.trim().toLowerCase()),
);
```

### Type Safety Without Escape Hatches
- **Never** use `any` or careless `as SomeType` assertions.
- Use `unknown` at external boundaries (API responses, `JSON.parse`, file readers, `catch (error: unknown)`) and narrow with type guards or schema validators.
- Prefer **readonly** arrays and properties (`readonly Task[]`, `Readonly<Props>`) to prevent accidental mutation of state or props.

### Explicit Component Contracts
- Keep component props minimal, self-documenting, and orthogonal.
- Accept domain callbacks (`onTaskApprove: (taskId: string) => void`) rather than leaking raw `React.Dispatch<React.SetStateAction<...>>` into child components.
- Provide sensible defaults via parameter destructuring (`variant = 'outlined'`, `disabled = false`).

---

## 4. Implementation & Verification Workflow

Follow this checklist on every engineering task:

```text
Engineering Progress:
- [ ] 1. Understand requirements, edge cases, and existing domain types
- [ ] 2. Discover existing @eleks-ui/components before creating UI
- [ ] 3. Model domain data and state using strict TypeScript types
- [ ] 4. Implement pure logic/hooks separately from presentational UI
- [ ] 5. Verify all UI states (loading, empty, error, success, keyboard focus)
- [ ] 6. Run `npm run lint` and `npm run build` to confirm zero warnings/errors
```
