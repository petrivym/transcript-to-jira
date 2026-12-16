import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getClaudeModelPricing,
  HAIKU_LONG_CONTEXT_INPUT_THRESHOLD,
} from '../../src/config/claude-pricing.js';
import {
  calculateClaudeCost,
  roundClaudeCostAmount,
  toPublicClaudeCost,
} from '../../src/helpers/calculate-claude-cost.js';
import {
  combineClaudeCost,
  combineClaudeUsage,
} from '../../src/helpers/combine-claude-usage.js';
import { extractClaudeUsage } from '../../src/helpers/extract-claude-usage.js';
import { toPublicClaudeUsage } from '../../src/helpers/to-public-claude-usage.js';

const assertClose = (actual, expected, epsilon = 1e-15) => {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `Expected ${actual} to be within ${epsilon} of ${expected}`,
  );
};

/**
 * Build usage via extractClaudeUsage so fixtures stay aligned with production.
 *
 * @param {{
 *   model: string,
 *   uncachedInputTokens?: number,
 *   outputTokens?: number,
 *   thinkingTokens?: number,
 *   cacheCreationInputTokens?: number,
 *   cacheReadInputTokens?: number,
 *   cacheCreationEphemeral5mInputTokens?: number,
 *   cacheCreationEphemeral1hInputTokens?: number,
 *   hasCacheCreationBreakdown?: boolean,
 *   totalInputTokens?: number,
 * }} overrides
 */
const usageFixture = (overrides) => {
  const {
    model,
    uncachedInputTokens = 0,
    outputTokens = 0,
    thinkingTokens = 0,
    cacheCreationInputTokens = 0,
    cacheReadInputTokens = 0,
    cacheCreationEphemeral5mInputTokens = 0,
    cacheCreationEphemeral1hInputTokens = 0,
    hasCacheCreationBreakdown = false,
    totalInputTokens,
  } = overrides;

  const extracted = extractClaudeUsage(
    {
      model,
      usage: {
        input_tokens: uncachedInputTokens,
        output_tokens: outputTokens,
        cache_creation_input_tokens: cacheCreationInputTokens,
        cache_read_input_tokens: cacheReadInputTokens,
        cache_creation: hasCacheCreationBreakdown
          ? {
              ephemeral_5m_input_tokens: cacheCreationEphemeral5mInputTokens,
              ephemeral_1h_input_tokens: cacheCreationEphemeral1hInputTokens,
            }
          : null,
        output_tokens_details:
          thinkingTokens > 0 ? { thinking_tokens: thinkingTokens } : null,
      },
    },
    model,
  );

  if (typeof totalInputTokens !== 'number') {
    return extracted;
  }

  return {
    ...extracted,
    totalInputTokens,
    inputTokens: totalInputTokens,
    totalTokens: totalInputTokens + extracted.outputTokens,
  };
};

describe('Claude cost calculation', () => {
  it('A — Haiku 5.5 without cache', () => {
    const usage = usageFixture({
      model: 'claude-haiku-5-5',
      uncachedInputTokens: 19_158,
      outputTokens: 7_700,
    });
    const cost = calculateClaudeCost(usage);

    assert.equal(cost.status, 'complete');
    assertClose(cost.amount, 0.0057658);
    assert.equal(toPublicClaudeCost(cost).amount, 0.005766);
  });

  it('B — Sonnet 5.5 without cache', () => {
    const usage = usageFixture({
      model: 'claude-sonnet-5-5',
      uncachedInputTokens: 19_158,
      outputTokens: 7_700,
    });
    const cost = calculateClaudeCost(usage);

    assert.equal(cost.status, 'complete');
    assert.equal(cost.amount, 0.115316);
    assert.equal(toPublicClaudeCost(cost).amount, 0.115316);
  });

  it('C — Cache reads use cache-read rate only', () => {
    const usage = usageFixture({
      model: 'claude-sonnet-5-5',
      uncachedInputTokens: 10_000,
      cacheReadInputTokens: 5_000,
      outputTokens: 1_000,
    });
    const cost = calculateClaudeCost(usage);
    // 10000*2 + 5000*0.1 + 1000*10 = 20000 + 500 + 10000 = 30500 / 1e6
    assert.equal(cost.amount, 0.0305);

    const ifChargedAsInput =
      (10_000 * 2 + 5_000 * 2 + 1_000 * 10) / 1_000_000;
    assert.notEqual(cost.amount, ifChargedAsInput);
  });

  it('D — 5-minute and 1-hour cache writes are calculated separately', () => {
    const usage = usageFixture({
      model: 'claude-sonnet-5-5',
      uncachedInputTokens: 1_000,
      cacheCreationInputTokens: 3_000,
      cacheCreationEphemeral5mInputTokens: 2_000,
      cacheCreationEphemeral1hInputTokens: 1_000,
      hasCacheCreationBreakdown: true,
      outputTokens: 500,
    });
    const cost = calculateClaudeCost(usage);
    // 1000*2 + 2000*2.5 + 1000*4 + 500*10 = 2000+5000+4000+5000 = 16000 / 1e6
    assert.equal(cost.amount, 0.016);
  });

  it('E — Mixed cache usage aggregates all line items', () => {
    const usage = usageFixture({
      model: 'claude-haiku-5-5',
      uncachedInputTokens: 2_000,
      cacheCreationInputTokens: 1_500,
      cacheCreationEphemeral5mInputTokens: 1_000,
      cacheCreationEphemeral1hInputTokens: 500,
      hasCacheCreationBreakdown: true,
      cacheReadInputTokens: 3_000,
      outputTokens: 800,
    });
    const cost = calculateClaudeCost(usage);
    // 2000*0.1 + 1000*0.125 + 500*0.2 + 3000*0.01 + 800*0.5
    // = 200 + 125 + 100 + 30 + 400 = 855 / 1e6
    assertClose(cost.amount, 0.000855);
  });

  it('F — thinking tokens are observational and not billed twice', () => {
    const response = {
      model: 'claude-sonnet-5-5',
      usage: {
        input_tokens: 1_000,
        output_tokens: 500,
        output_tokens_details: { thinking_tokens: 200 },
      },
    };
    const usage = extractClaudeUsage(response, 'claude-sonnet-5-5');
    assert.equal(usage.outputTokens, 500);
    assert.equal(usage.thinkingTokens, 200);
    assert.equal(toPublicClaudeUsage(usage).thinkingTokens, 200);

    const cost = calculateClaudeCost(usage);
    // Billed on output_tokens only: 1000*2 + 500*10 = 7000 / 1e6
    assert.equal(cost.amount, 0.007);
  });

  it('G — Multiple models in one request use each model’s pricing', () => {
    const haikuUsage = toPublicClaudeUsage(
      usageFixture({
        model: 'claude-haiku-5-5',
        uncachedInputTokens: 5_853,
        outputTokens: 256,
      }),
    );
    const sonnetUsage = toPublicClaudeUsage(
      usageFixture({
        model: 'claude-sonnet-5-5',
        uncachedInputTokens: 13_305,
        outputTokens: 7_444,
      }),
    );
    const haikuCost = calculateClaudeCost(
      usageFixture({
        model: 'claude-haiku-5-5',
        uncachedInputTokens: 5_853,
        outputTokens: 256,
      }),
    );
    const sonnetCost = calculateClaudeCost(
      usageFixture({
        model: 'claude-sonnet-5-5',
        uncachedInputTokens: 13_305,
        outputTokens: 7_444,
      }),
    );

    const combinedUsage = combineClaudeUsage(sonnetUsage, haikuUsage);
    const combinedCost = combineClaudeCost(sonnetCost, haikuCost);

    assert.equal(combinedUsage.inputTokens, 19_158);
    assert.equal(combinedUsage.outputTokens, 7_700);
    assert.equal(combinedUsage.model, 'claude-sonnet-5-5');
    assert.equal(combinedCost.status, 'complete');
    assert.equal(combinedCost.amount, 0.101763);
  });

  it('H — Long-context Haiku uses the higher pricing tier', () => {
    const totalInputTokens = HAIKU_LONG_CONTEXT_INPUT_THRESHOLD + 1;
    const pricing = getClaudeModelPricing('claude-haiku-5-5', {
      totalInputTokens,
    });
    assert.equal(pricing.inputPerMillion, 0.5);
    assert.equal(pricing.outputPerMillion, 2.5);
    assert.equal(pricing.cacheWrite5mPerMillion, 0.625);
    assert.equal(pricing.cacheWrite1hPerMillion, 1.0);
    assert.equal(pricing.cacheReadPerMillion, 0.05);

    const usage = usageFixture({
      model: 'claude-haiku-5-5',
      uncachedInputTokens: 50_000,
      cacheReadInputTokens: 50_001,
      outputTokens: 1_000,
      totalInputTokens,
    });
    const cost = calculateClaudeCost(usage);
    // 50000*0.5 + 50001*0.05 + 1000*2.5 = 25000 + 2500.05 + 2500 = 30000.05 / 1e6
    assert.equal(cost.amount, 0.03000005);

    const shortPricing = getClaudeModelPricing('claude-haiku-5-5', {
      totalInputTokens: HAIKU_LONG_CONTEXT_INPUT_THRESHOLD,
    });
    assert.equal(shortPricing.inputPerMillion, 0.1);
  });

  it('I — Unknown model IDs do not fall back to another model’s rates', () => {
    const warn = console.warn;
    const warnings = [];
    console.warn = (...args) => {
      warnings.push(args.join(' '));
    };

    try {
      const cost = calculateClaudeCost(
        usageFixture({
          model: 'claude-opus-imaginary',
          uncachedInputTokens: 1_000,
          outputTokens: 1_000,
        }),
      );
      assert.equal(cost.amount, null);
      assert.equal(cost.status, 'unavailable');
      assert.notEqual(cost.amount, 0);
      assert.match(warnings.join('\n'), /claude-opus-imaginary/);
    } finally {
      console.warn = warn;
    }
  });

  it('J — Missing usage / incomplete cache breakdown does not yield $0', () => {
    const missingBreakdown = calculateClaudeCost(
      usageFixture({
        model: 'claude-sonnet-5-5',
        uncachedInputTokens: 100,
        cacheCreationInputTokens: 50,
        hasCacheCreationBreakdown: false,
        outputTokens: 10,
      }),
    );
    assert.equal(missingBreakdown.amount, null);
    assert.equal(missingBreakdown.status, 'incomplete');

    const inconsistent = calculateClaudeCost(
      usageFixture({
        model: 'claude-sonnet-5-5',
        uncachedInputTokens: 100,
        cacheCreationInputTokens: 50,
        cacheCreationEphemeral5mInputTokens: 10,
        cacheCreationEphemeral1hInputTokens: 10,
        hasCacheCreationBreakdown: true,
        outputTokens: 10,
      }),
    );
    assert.equal(inconsistent.amount, null);
    assert.equal(inconsistent.status, 'incomplete');
  });

  it('K — Calculations retain precision until final display rounding', () => {
    const usage = usageFixture({
      model: 'claude-haiku-5-5',
      uncachedInputTokens: 19_158,
      outputTokens: 7_700,
    });
    const raw = calculateClaudeCost(usage);
    assertClose(raw.amount, 0.0057658);
    assert.notEqual(
      roundClaudeCostAmount(raw.amount),
      raw.amount,
      'raw amount should retain sub-display precision before rounding',
    );

    const publicCost = toPublicClaudeCost(raw);
    assert.equal(publicCost.amount, 0.005766);
    assert.equal(publicCost.status, 'complete');
  });
});
