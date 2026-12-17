---
paths:
  - "src/**/*.{ts,tsx}" 
---

# Project Architecture Conventions

Use this rule for application code under `frontend/src/` (features, shared, app entry).  
Do **not** apply these conventions when editing vendored ELEKS UI sources under `frontend/src/components/eleks-ui/`.  
For UI component selection, imports, theming, and styling, follow the `eleks-ui-design-system` skill.  
For where new code belongs and reuse decisions, follow the `architecture-guidelines` skill. Do not duplicate those decision workflows here.

## 1. Feature-based organization

Prefer a simple feature-based layout. Create only the directories that are needed:

```text
frontend/
  src/
    features/
      meeting-wizard/
        components/
        hooks/
        helpers/
        constants/
        types/
    shared/
      components/
      hooks/
      helpers/
      toast/
```

- Keep feature-specific code inside its feature.
- Move code to `shared/` only when it is genuinely used by multiple features.
- Do not introduce extra layers (`services`, `repositories`, `adapters`, `factories`) without a concrete need.
- Follow existing folder names when they are already consistent (`components` / `helpers`). Prefer those over renaming solely to match alternate names such as `ui` / `lib`.

## 2. Index files and barrel exports

Use `index.ts` / `index.tsx` to organize and expose a module's **public** API.

| File | Use when |
| --- | --- |
| `index.ts` | Public exports are types, constants, helpers, hooks, or other non-JSX modules |
| `index.tsx` | Public exports include React components or other JSX |

- Prefer importing from a directory's public entry point instead of deeply nested implementation files.
- Use **named exports**. Do not use default exports for feature/shared modules (including `App`).
- Keep exports **explicit**. Re-export only the public surface. Do not use wildcard `export *` that unintentionally exposes internals.
- Do **not** create an index file in every directory. Add one when a folder has a clear public API consumed by other modules.
- Avoid circular dependencies between barrels and implementation files.
- **Internal imports within the same module** must target implementation files directly. Do not import a module through its own `index` file.

### Example usage

```tsx
import {
  TranscriptStep,
  WizardStepper,
} from '../features/meeting-wizard/components';
import {
  countWords,
  isTranscriptReady,
} from '../features/meeting-wizard/helpers';
```

Until a `@/` (or similar) path alias for `frontend/src/` exists, use relative imports or the existing `@eleks-ui/*` aliases only.

## 3. Arrow functions

Use arrow functions instead of `function` declarations in application source.

- React components, custom hooks, helpers, and utilities must use arrow functions.
- Event handlers and callbacks should use arrow functions.
- Prefer `const` declarations with named exports.

Preferred:

```tsx
export const TranscriptStep = () => {
  return <div>Transcript</div>;
};

export const countWords = (text: string): number => {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
};

export const useMeetingWizard = () => {
  // Hook implementation
};
```

Avoid:

```tsx
export function TranscriptStep() {
  return <div>Transcript</div>;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
```

## 4. General requirements

- Apply these conventions consistently to **new and modified** application code.
- Follow existing project architecture; avoid unnecessary refactors that only rename folders or rewrite working modules.
- Do not introduce additional dependencies for these conventions.
- Keep conventions compatible with TypeScript and the ELEKS UI design system (`@eleks-ui/components`, `@eleks-ui/theme`, `@mui/icons-material`).
- Match Prettier: single quotes in TS/TSX (`singleQuote: true`).
- If an existing technical constraint conflicts with these conventions, explain the conflict before changing the implementation.
