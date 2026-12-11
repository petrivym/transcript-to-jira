# Transcript to Jira — Claude Agent Guide

React 19 + TypeScript 7 + Vite 8 application using the **ELEKS UI** design system (`@eleks-ui/components`, `@eleks-ui/theme`).

## Commands

- `npm run dev` — Start Vite development server with HMR
- `npm run lint` — Run Oxlint static analysis (`oxlint`)
- `npm run build` — Type-check (`tsc -b`) and build production bundle (`vite build`)
- `npm run preview` — Preview production build locally

## Active Agent Skills (`.claude/skills/` & `.cursor/skills/`)

Always apply these project skills according to the task at hand:

1. **`eleks-ui`** (`eleks-ui/SKILL.md`) — **Mandatory for all UI work.** Import components exclusively from `@eleks-ui/components`, theme utilities from `@eleks-ui/theme`, and icons from `@mui/icons-material`. Verify exports in `src/components/eleks-ui/components/index.tsx`.
2. **`react-ts`** (`react-ts/SKILL.md`) — **Senior React 19 + TypeScript 7 engineering standards.** Enforces feature-first architecture (`src/features/<domain>/`), derived state during render, and strict compiler compliance.
3. **`react-ts-design-patterns`** (`react-ts-design-patterns/SKILL.md`) — **Production design patterns.** Use discriminated unions (`AsyncState<T>`), headless custom hooks, slot/composition props, strategy lookup maps (`Record<K, V>`), and guarded context hooks.
4. **`ui-design-best-practices`** (`ui-design-best-practices/SKILL.md`) — **UI/UX & accessibility standards.** Enforce the 8px spacing scale, `<Heading>` hierarchy, 5-state UI completeness (Idle, Skeleton Loading, Populated, `NoResultState`, `Alert`/`ErrorState`), and WCAG 2.1 AA form ergonomics.
5. **`expressjs-backend-bff`** (`expressjs-backend-bff/SKILL.md`) — **Senior Express.js + TypeScript BFF standards.** Layered routing/controller/service architecture, request validation, centralized `AppError` handling, security hardening (`helmet`, CORS, rate limiting, secret isolation), and SSE/proxy patterns.
6. **`frontend-system-design`** (`frontend-system-design/SKILL.md`) — **Frontend & Full-Stack System Design (RADIO framework).** Client-server topology, state taxonomy, idempotent batch operations, cancellation, and resilience patterns.
7. **`claude-agent-setup`** (`claude-agent-setup/SKILL.md`) — **Claude & Cursor Agent configuration best practices.** 3-tier context architecture (`CLAUDE.md` + `SKILL.md` + references), frontmatter rules, subagent orchestration, and closed-loop verification.

## Non-Negotiable Compiler & Codebase Rules

- **Strict Type Imports (`verbatimModuleSyntax: true`)**: Always use `import type { ... }` and `export type { ... }` for types.
- **Erasable TypeScript Only (`erasableSyntaxOnly: true`)**: Never use `enum` or `namespace`; use `as const` objects with derived union types.
- **Zero Direct MUI Component Imports**: Never import UI components from `@mui/material` in application code; use `@eleks-ui/components` (e.g., use `<TextField select>` + `<MenuItem>` for dropdowns).
- **Definition of Done**: Every code change must pass `npm run lint` and `npm run build` with zero errors.
