# Claude API Usage and Cost Audit Report

**Date:** 2026-05-11  
**Scope:** Token usage accounting and estimated Anthropic API cost calculation only. Production model, Analyzer prompts, AnalysisSchema, and Business Validator were not changed.

## 1. Root cause of the `$0.101763` discrepancy

The figure **Input 19,158 / Output 7,700 / Cost $0.101763** is **not stored** in repository result files. It is **arithmetically consistent** with the shared calculator under either of:

1. **Most likely (production pipeline):** combined Haiku pre-validation + Sonnet main analysis, each priced with its own rates. Example integers matching the rounded total and `CLAUDE_PREVALIDATION_MAX_TOKENS=256`:
   - Haiku: 5,853 in + 256 out → `$0.0007133`
   - Sonnet: 13,305 in + 7,444 out → `$0.10105`
   - Combined: 19,158 / 7,700 → **`$0.101763`**
2. **Also exact:** Sonnet-only with cache reads: uncached 12,025 + cache_read 7,133 + output 7,700 → same `$0.101763`.

Naive no-cache Sonnet on the same totals would be **`$0.115316`**. Naive Haiku would be **`$0.005766`**. Comparing the UI’s combined totals to a single-model no-cache formula creates an apparent discrepancy even when per-call pricing is correct. The UI previously showed only combined totals without making multi-stage pricing obvious.

## 2. Actual model ID for `$0.101763`

**Not recoverable from repo artifacts.** At audit time, production used `claude-sonnet-5-5` (analysis) and `claude-haiku-5-5` (pre-validation). Production has since migrated main analysis to `claude-haiku-5-5` with `CLAUDE_ANALYSIS_EFFORT=high`; this report preserves the historical Sonnet-era reconstruction. A Sonnet-only cache-read reconstruction is mathematically possible but less likely because the app does not set `cache_control`.

## 3. Official pricing sources and verification date

Verified against [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) on **2026-05-11**:

| Model ID | Tier | Input | Output | 5m write | 1h write | Cache read |
| --- | --- | --- | --- | --- | --- | --- |
| `claude-sonnet-5-5` | standard | $2 | $10 | $2.50 | $4 | $0.10 |
| `claude-haiku-5-5` | ≤100k prompt | $0.10 | $0.50 | $0.125 | $0.20 | $0.01 |
| `claude-haiku-5-5` | >100k prompt | $0.50 | $2.50 | $0.625 | $1 | $0.05 |

Haiku long-context threshold uses **total prompt input including cache reads and writes**.

## 4. Files changed

- `backend/src/config/claude-pricing.js`
- `backend/src/helpers/extract-claude-usage.js`
- `backend/src/helpers/to-public-claude-usage.js`
- `backend/src/helpers/calculate-claude-cost.js`
- `backend/src/helpers/combine-claude-usage.js`
- `backend/src/services/meeting-analysis.service.js`
- `backend/tests/evaluation/analyze-transcript-experiment.js`
- `backend/tests/unit/calculate-claude-cost.test.js` (new)
- `backend/tests/unit/haiku-experiment-config.test.js`
- `docs/api-contract.md`
- `docs/claude-cost-audit-report.md` (this file)
- `frontend/src/shared/api/types.ts`
- `frontend/src/shared/api/index.ts`
- `frontend/src/features/meeting-wizard/components/AnalysisUsageStats/AnalysisUsageStats.tsx`

## 5. Pricing configuration structure

Centralized in `CLAUDE_MODEL_PRICING` keyed by **exact model ID**. Haiku stores `standard` and `longContext` rate objects. `getClaudeModelPricing(modelId, { totalInputTokens })` selects the Haiku tier when `totalInputTokens > 100_000`. Unknown IDs return `null` (no silent fallback).

## 6. Usage fields handled

From Anthropic SDK `usage`:

- `input_tokens` → `uncachedInputTokens`
- `output_tokens` → `outputTokens` (authoritative billed output, includes thinking)
- `cache_creation_input_tokens` / `cache_read_input_tokens`
- `cache_creation.ephemeral_5m_input_tokens` / `ephemeral_1h_input_tokens`
- `output_tokens_details.thinking_tokens` → `thinkingTokens` (observability only)

Totals: `totalInputTokens = uncached + cache_creation + cache_read`; `totalTokens = totalInput + output`.

## 7. Cost formula

```
standardInputCost = uncachedInputTokens * inputRate / 1e6
cacheWrite5mCost  = ephemeral5mTokens * cacheWrite5mRate / 1e6
cacheWrite1hCost  = ephemeral1hTokens * cacheWrite1hRate / 1e6
cacheReadCost     = cacheReadTokens * cacheReadRate / 1e6
outputCost        = outputTokens * outputRate / 1e6
totalCost         = sum of the above
```

Thinking tokens are **not** added again. Cache creation without a consistent 5m/1h breakdown → `status: 'incomplete'`, `amount: null` (never `$0`). Unknown model → `status: 'unavailable'`, `amount: null`, with a console warning.

Internal amounts stay unrounded; `toPublicClaudeCost` / `combineClaudeCost` round to 6 decimal places once for display.

## 8. Example calculations

**Haiku 5.5, no cache, 19,158 / 7,700:**  
`(19158 * 0.1 + 7700 * 0.5) / 1e6 = 0.0057658` → display `$0.005766`

**Sonnet 5.5, no cache, 19,158 / 7,700:**  
`(19158 * 2 + 7700 * 10) / 1e6 = 0.115316`

**Combined Haiku + Sonnet (example above):** `$0.101763`

## 9. Test results

- `tests/unit/calculate-claude-cost.test.js` — Tests A–K: **pass**
- `tests/unit/haiku-experiment-config.test.js` — **pass**
- `tests/meetings-analyze.test.js`, `tests/integration/transcript-prevalidation.integration.test.js`, `tests/integration/mat-01-analyze.integration.test.js` — **pass**

Historical benchmark JSON under `backend/tests/results/` was **not** overwritten.

## 10. Updated API response shape

Backward-compatible additions:

- `usage.thinkingTokens` (number; subset of `outputTokens`)
- `cost.status`: `'complete' | 'incomplete' | 'unavailable'`
- Same fields on `usageBreakdown` / `costBreakdown` stage objects

Existing usage and cost fields remain.

## 11. Remaining limitations

- The original UI snapshot for `$0.101763` cannot be re-identified without stored `usageBreakdown`.
- Prompt caching is not enabled in request builders; cache fields are handled if Anthropic returns them.
- Batch / priority / fast-mode / data-residency multipliers are not modeled (app uses standard Messages API).
- Combined `usage.model` remains the main analysis model for backward compatibility; per-stage models live in `usageBreakdown`.
- Incomplete estimates surface as `amount: null` plus `status`, not a fabricated zero.
