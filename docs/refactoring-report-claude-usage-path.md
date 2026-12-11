# Refactoring Report — Claude Usage / Cost Path

**Date:** 2026-05-11  
**Goal:** Improve readability and DRY without changing behavior, API contracts, prompts, schemas, validators, or model configuration.

## 1. Main code quality issues identified

1. **Triplicated structured-parse guards** (`refusal` / `max_tokens` / `parsed_output == null`) in analysis, pre-validation, and experiment runners.
2. **Duplicated usage → cost → public usage pipeline** across the same three call sites.
3. **Duplicated Messages API request skeleton** between production analysis and pre-validation services.
4. **Repeated per-MTok line-cost math** and USD cost envelope literals in the cost helpers.
5. **Duplicated cost-status fallback** (`status ?? amount == null ? incomplete : complete`) in backend combine + frontend UI.
6. **UI row/caption logic embedded in the React component**, harder to reuse/test than pure helpers.
7. **Test fixtures hand-built** the extract-usage shape, risking drift from production extraction.

## 2. Files modified

**New**

- `backend/src/helpers/claude-parse-response.js`
- `backend/src/helpers/build-claude-parse-params.js`
- `docs/refactoring-report-claude-usage-path.md`

**Updated**

- `backend/src/helpers/calculate-claude-cost.js`
- `backend/src/helpers/combine-claude-usage.js`
- `backend/src/helpers/extract-claude-usage.js`
- `backend/src/services/claude-analysis.service.js`
- `backend/src/services/transcript-prevalidation.service.js`
- `backend/src/services/meeting-analysis.service.js`
- `backend/tests/evaluation/analyze-transcript-experiment.js`
- `backend/tests/unit/calculate-claude-cost.test.js`
- `frontend/src/features/meeting-wizard/helpers/formatAnalysisStats.ts`
- `frontend/src/features/meeting-wizard/helpers/index.ts`
- `frontend/src/features/meeting-wizard/components/AnalysisUsageStats/AnalysisUsageStats.tsx`

## 3. Refactoring changes made

| Change                         | Detail                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Shared parse guards            | `assertClaudeStructuredParseSucceeded`                                                                                    |
| Shared usage/cost assembly     | `measureClaudeParseUsage(response, model, { roundCost })`                                                                 |
| Shared production parse params | `buildClaudeTranscriptParseParams` (no effort/thinking; experiments keep their own builder)                               |
| Cost internals                 | `lineCost`, `claudeCostEnvelope`, `resolveClaudeCostStatus`, `hasConsistentCacheCreationBreakdown`, `sumTotalInputTokens` |
| Combine costs                  | Uses shared status + envelope helpers                                                                                     |
| Frontend                       | `buildAnalysisUsageRows`, `getEstimatedCostCaption`, `resolveClaudeCostStatus`; component is layout-only                  |
| Tests                          | `usageFixture` builds via `extractClaudeUsage`                                                                            |
| Style                          | Import order fixed in `meeting-analysis.service.js`; documented why analysis is combine primary                           |

## 4. Why this improves maintainability

- One place to update Claude parse failure handling and usage/cost extraction.
- Production services read as orchestration, not copy-pasted plumbing.
- Cost envelope/status rules stay consistent between single-call, combine, and UI.
- UI presentation logic can be unit-tested without mounting React.
- Fixtures cannot silently diverge from `extractClaudeUsage` field names.

## 5. Tests executed and results

**Baseline (before):** 48 related tests pass.

**After refactor:**

| Suite                                                            | Result                                                                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `tests/unit/calculate-claude-cost.test.js`                       | pass                                                                                                         |
| `tests/unit/haiku-experiment-config.test.js`                     | pass                                                                                                         |
| `tests/meetings-analyze.test.js`                                 | pass                                                                                                         |
| `tests/integration/transcript-prevalidation.integration.test.js` | pass                                                                                                         |
| `tests/integration/mat-01-analyze.integration.test.js`           | pass                                                                                                         |
| `tests/integration/rr-01-release-readiness.regression.test.js`   | pass                                                                                                         |
| Frontend `npm run type-check`                                    | pass                                                                                                         |
| Frontend `npm run lint`                                          | pass                                                                                                         |
| Backend `npm run lint`                                           | pre-existing error in `haiku-experiment.evaluation.js` (`no-useless-assignment`); unrelated to this refactor |

No test expectations were weakened or rewritten to hide regressions. MAT-01 and RR-01 pass when run alone / with the cost suite.

## 6. Behavior changes or potential risks

**Intended behavior change:** none.

**Risks considered and avoided:**

- Did not merge experiment request building into production params (effort/thinking must stay experiment-only).
- Preserved unrounded stage costs + round-once on combine.
- Preserved `toPublicClaudeCost` status fallback (`cost.status ?? 'incomplete'`).
- Did not change pricing tables, cache-breakdown incomplete rules, prompts, schemas, or validators.

## 7. Remaining opportunities (not implemented)

1. Surface `usageBreakdown` / `costBreakdown` in the UI (feature, not pure refactor).
2. Dedicated unit tests for `formatAnalysisStats` helpers.
3. Extract `throwTranscriptNotConversation` from `meeting-analysis.service.js` (low value).
4. Broader validator/prompt module cleanup (out of scope; high risk to extraction semantics).
5. Cross-stack constant for 6 decimal places (would need a shared package).
