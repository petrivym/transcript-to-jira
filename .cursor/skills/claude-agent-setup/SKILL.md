---
name: claude-agent-setup
description: Best practices for configuring, structuring, and orchestrating Claude Code and Cursor AI agents. Covers CLAUDE.md authoring, modular .claude/skills and .cursor/skills design, progressive disclosure, subagent orchestration, hooks, MCP server configuration, and verification loops. Use when creating or updating CLAUDE.md, agent skills, rules, subagents, or AI coding workflows.
---

# Claude & Cursor Agent Setup Best Practices

Design high-leverage, token-efficient agent configurations across **`CLAUDE.md`**, **`.claude/skills/`**, and **`.cursor/skills/`** so AI agents execute with senior-level precision, zero hallucinated imports, and deterministic verification.

---

## 1. The 3-Tier Agent Context Architecture

Avoid dumping thousands of lines into a single instruction file. Structure agent context in three progressive tiers:

| Tier | Artifact | Loaded When | Ideal Size & Purpose |
|---|---|---|---|
| **Tier 1: Always-On Root Memory** | `CLAUDE.md` | Every turn | **< 100 lines.** Stack summary, exact build/lint/test commands, skill index, and non-negotiable compiler/architecture rules. |
| **Tier 2: Domain Skills** | `.claude/skills/<name>/SKILL.md` & `.cursor/skills/<name>/SKILL.md` | Matched by `description` trigger terms | **100–350 lines.** Actionable patterns, concrete code templates, checklists, and decision matrices for a specific domain. |
| **Tier 3: Deep Reference & Scripts** | `reference.md`, `examples.md`, `scripts/*` inside a skill folder | On-demand when linked from `SKILL.md` | Deep API catalogs, edge-case tables, or deterministic validation scripts (1 level deep from `SKILL.md`). |

---

## 2. Authoring High-Signal `CLAUDE.md` Files

A production `CLAUDE.md` must be concise, scannable, and command-driven:

1. **Exact Commands First**: Document exact CLI commands (`npm run dev`, `npm run lint`, `npm run build`, `npm test`) so the agent never guesses scripts.
2. **Skill Routing Table**: Explicitly list every project skill in `.claude/skills/` and when the agent must read it.
3. **Negative Constraints & Compiler Flags**: State hard invariants that override default LLM training priors (e.g., `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, "Never import from `@mui/material`; always use `@eleks-ui/components`").
4. **Definition of Done**: Require deterministic verification (`npm run lint && npm run build`) before completing any code task.

---

## 3. Designing Effective `SKILL.md` Files

### Frontmatter Rules
```yaml
---
name: kebab-case-skill-name
description: Third-person summary stating WHAT capabilities the skill provides and WHEN the agent must apply it (include concrete trigger keywords).
---
```
- **Third-Person Descriptions**: Write `"Enforces Express.js BFF patterns... Use when building API routes or middleware"`, never `"I can help you with Express"`.
- **Auto-Invocation vs. Explicit Only**:
  - Omit `disable-model-invocation: true` for core engineering standards (UI design system, React/TS rules, system design) so the agent applies them automatically.
  - Include `disable-model-invocation: true` only for manual slash-command workflows (e.g., release scripts or destructive migrations).

### Content Principles
- **Signal Over Explanation**: Do not explain what React or TypeScript is. Provide project-specific rules, copy-pasteable canonical patterns, and anti-pattern comparisons (`// BAD` vs `// GOOD`).
- **Checklists & Decision Tables**: Use Markdown tables and step-by-step checklists to guide multi-step reasoning.
- **Cross-Tool Parity**: Mirror project skills in both `.claude/skills/<skill-name>/SKILL.md` and `.cursor/skills/<skill-name>/SKILL.md` so developers get identical behavior in Claude Code and Cursor.

---

## 4. Subagent & Workflow Orchestration Patterns

When configuring specialized subagents (`.claude/agents/<agent-name>.md`) or orchestrating complex tasks:

1. **Single-Responsibility Subagents**:
   - **Planner / Architect**: Reads requirements and codebase, outputs an implementation plan and file contract without mutating files.
   - **Implementer**: Executes scoped code changes following `eleks-ui`, `react-ts`, and `expressjs-backend-bff` skills.
   - **Verifier / Reviewer**: Runs `npm run lint`, `npm run build`, and audits against accessibility (WCAG 2.1 AA) and 5-state UI completeness.
2. **Closed-Loop Verification**:
   - Every agent workflow must include a self-healing verification loop:
     ```text
     Implement Change → Run `npm run lint` & `npm run build` → Fix Diagnostics → Re-verify Until 0 Errors
     ```
3. **Hooks & Guardrails (`.claude/settings.json`)**:
   - Use `PostToolUse` hooks for fast file-scoped formatting/linting and `PreToolUse` guardrails to block destructive shell commands or edits to generated artifacts.

---

## 5. Checklist for Adding or Updating Agent Skills

```text
Agent Setup Checklist:
- [ ] 1. Verify frontmatter has lowercase hyphenated `name` and specific third-person `description`
- [ ] 2. Keep `SKILL.md` under 500 lines with concrete TypeScript/React code examples
- [ ] 3. Ensure all code examples obey project compiler flags (`import type`, no `enum`, `@eleks-ui/*`)
- [ ] 4. Sync skill files between `.cursor/skills/` and `.claude/skills/`
- [ ] 5. Register the skill in `CLAUDE.md` under Active Agent Skills
```
