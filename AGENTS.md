# Agent guide — transcript-to-jira

Short entrypoint for AI agents working in this repository.

## Stack

- React 19 + TypeScript + Vite
- ELEKS UI (`@eleks-ui/components`, `@eleks-ui/theme`) with `@mui/icons-material` for icons
- Vitest + React Testing Library
- Prettier (`singleQuote: true`) and ESLint

## Where instructions live

| Need                                                    | Source                                                                                                |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Feature layout, barrels, named exports, arrow functions | `.cursor/rules/project-architecture.mdc` (always apply)                                               |
| Where to put new code / reuse decisions                 | `.cursor/skills/architecture-guidelines/SKILL.md`                                                     |
| UI components, imports, theming, styling                | `.cursor/skills/eleks-ui-design-system/SKILL.md` (canonical; keep `.claude/skills/eleks-ui/` in sync) |
| Tests                                                   | `.cursor/skills/react-testing/SKILL.md`                                                               |
| ELEKS MCP (Figma + component docs)                      | `.cursor/mcp.json` (canonical for Cursor). Keep root `.mcp.json` identical for other tooling.         |

Do **not** edit vendored ELEKS UI sources under `src/components/eleks-ui/` unless explicitly asked.

## Useful scripts

Inspect `package.json` before inventing commands. Common scripts:

- `npm run dev`
- `npm run test` / `npm run test:run`
- `npm run type-check`
- `npm run lint` / `npm run lint:fix`
- `npm run format` / `npm run format:check`
- `npm run validate` (lint + format check)
- `npm run build`

## Secrets

- `.env` is gitignored. Never commit tokens or credentials.
- ELEKS MCP reads `FIGMA_ACCESS_TOKEN` via `${FIGMA_ACCESS_TOKEN}` interpolation in the MCP config — do not hardcode the token in repo files.
