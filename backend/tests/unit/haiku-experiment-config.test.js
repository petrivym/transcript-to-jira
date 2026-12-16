import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { env } from '../../src/config/env.js';
import { getClaudeModelPricing } from '../../src/config/claude-pricing.js';
import { calculateClaudeCost } from '../../src/helpers/calculate-claude-cost.js';
import { extractClaudeUsage } from '../../src/helpers/extract-claude-usage.js';
import { ERROR_CODES } from '../../src/constants/errors.js';
import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';
import {
  assertHaikuRequestShape,
  buildAnalyzeRequestParams,
  EXPERIMENT_VARIANTS,
  resolveExperimentVariant,
} from '../evaluation/experiment-variants.js';
import { anthropic } from '../../src/config/anthropic.js';
import { withMockedClaudeParse } from '../helpers/mock-anthropic.js';
import { analyzeTranscriptForExperiment } from '../evaluation/analyze-transcript-experiment.js';

describe('Haiku 5.5 experiment configuration', () => {
  it('keeps production default model as Haiku from env', () => {
    assert.equal(env.CLAUDE_MODEL, 'claude-haiku-5-5');
    assert.equal(env.CLAUDE_ANALYSIS_EFFORT, 'medium');
    assert.equal(
      resolveExperimentVariant('sonnet-baseline').model,
      'claude-sonnet-5-5',
    );
  });

  it('configures historical Sonnet baseline without effort or legacy budget_tokens', () => {
    const variant = resolveExperimentVariant('sonnet-baseline');
    const params = buildAnalyzeRequestParams({
      model: variant.model,
      maxTokens: variant.maxTokens,
      system: 'system',
      transcript: 'Hello',
      format: zodOutputFormat(AnalysisSchema),
      effort: variant.effort,
      thinking: variant.thinking,
      omitSamplingParams: variant.omitSamplingParams,
    });

    assert.equal(params.model, 'claude-sonnet-5-5');
    assert.equal(params.output_config.format.type, 'json_schema');
    assert.equal(params.output_config.effort, undefined);
    assert.equal(params.thinking, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(params, 'temperature'), false);
  });

  it('configures Haiku Medium with correct model, effort, and format', () => {
    const variant = resolveExperimentVariant('haiku-medium');
    assert.equal(variant.model, 'claude-haiku-5-5');
    assert.equal(variant.effort, 'medium');

    const params = buildAnalyzeRequestParams({
      model: variant.model,
      maxTokens: variant.maxTokens,
      system: 'system',
      transcript: 'Hello',
      format: zodOutputFormat(AnalysisSchema),
      effort: variant.effort,
      thinking: variant.thinking,
      omitSamplingParams: variant.omitSamplingParams,
    });

    assertHaikuRequestShape(params);
    assert.equal(params.output_config.effort, 'medium');
    assert.equal(params.thinking.type, 'adaptive');
    assert.ok(params.output_config.format);
    assert.equal(params.output_config.format.type, 'json_schema');
  });

  it('configures Haiku High with correct model and effort', () => {
    const variant = resolveExperimentVariant('haiku-high');
    const params = buildAnalyzeRequestParams({
      model: variant.model,
      maxTokens: variant.maxTokens,
      system: 'system',
      transcript: 'Hello',
      format: zodOutputFormat(AnalysisSchema),
      effort: variant.effort,
      thinking: variant.thinking,
      omitSamplingParams: true,
    });

    assertHaikuRequestShape(params);
    assert.equal(params.output_config.effort, 'high');
  });

  it('omits unsupported Haiku sampling parameters and never sets budget_tokens', () => {
    const params = buildAnalyzeRequestParams({
      model: 'claude-haiku-5-5',
      maxTokens: 8192,
      system: 'system',
      transcript: 'Hello',
      format: zodOutputFormat(AnalysisSchema),
      effort: 'medium',
      thinking: { type: 'adaptive' },
      omitSamplingParams: true,
    });

    assert.equal('temperature' in params, false);
    assert.equal('top_p' in params, false);
    assert.equal('top_k' in params, false);
    assert.equal('budget_tokens' in (params.thinking ?? {}), false);
  });

  it('does not let effort overwrite structured output format', () => {
    const format = zodOutputFormat(AnalysisSchema);
    const params = buildAnalyzeRequestParams({
      model: 'claude-haiku-5-5',
      maxTokens: 8192,
      system: 'system',
      transcript: 'Hello',
      format,
      effort: 'high',
      thinking: { type: 'adaptive' },
      omitSamplingParams: true,
    });

    assert.equal(params.output_config.format, format);
    assert.equal(params.output_config.effort, 'high');
  });

  it('rejects legacy budget_tokens thinking configuration', () => {
    assert.throws(() =>
      buildAnalyzeRequestParams({
        model: 'claude-haiku-5-5',
        maxTokens: 8192,
        system: 'system',
        transcript: 'Hello',
        format: zodOutputFormat(AnalysisSchema),
        effort: 'medium',
        thinking: /** @type {any} */ ({
          type: 'enabled',
          budget_tokens: 2000,
        }),
      }),
    );
  });

  it('exposes the three expected experiment variants', () => {
    assert.deepEqual(Object.keys(EXPERIMENT_VARIANTS).sort(), [
      'haiku-high',
      'haiku-medium',
      'sonnet-baseline',
    ]);
  });

  it('calculates Haiku pricing with official ≤100k rates', () => {
    const pricing = getClaudeModelPricing('claude-haiku-5-5', {
      totalInputTokens: 100_000,
    });
    assert.equal(pricing.inputPerMillion, 0.1);
    assert.equal(pricing.outputPerMillion, 0.5);

    const usage = extractClaudeUsage(
      {
        model: 'claude-haiku-5-5',
        usage: { input_tokens: 100_000, output_tokens: 100_000 },
      },
      'claude-haiku-5-5',
    );
    const cost = calculateClaudeCost(usage);
    // 100k * 0.1 + 100k * 0.5 = 0.01 + 0.05 = 0.06 (standard tier)
    assert.ok(Math.abs(cost.amount - 0.06) < 1e-15);
    assert.equal(cost.status, 'complete');
  });

  it('parses structured output even when thinking blocks precede the final answer', async () => {
    const variant = resolveExperimentVariant('haiku-medium');
    const analysis = {
      actions: [],
      decisions: [],
      risks: [],
      openQuestions: [],
    };

    await withMockedClaudeParse(async (params) => {
      assert.equal(params.model, 'claude-haiku-5-5');
      assert.equal(params.output_config.effort, 'medium');
      assert.ok(params.output_config.format);
      return {
        id: 'msg_think',
        type: 'message',
        role: 'assistant',
        model: 'claude-haiku-5-5',
        stop_reason: 'end_turn',
        content: [
          { type: 'thinking', thinking: '', signature: 'sig' },
          { type: 'text', text: '{}' },
        ],
        parsed_output: analysis,
        usage: { input_tokens: 10, output_tokens: 20 },
      };
    }, async () => {
      const result = await analyzeTranscriptForExperiment('Hi there.', variant);
      assert.deepEqual(result.analysis, analysis);
      assert.deepEqual(result.contentBlockTypes, ['thinking', 'text']);
      assert.equal(result.stopReason, 'end_turn');
    });
  });

  it('treats refusals as errors, not empty successful analyses', async () => {
    const variant = resolveExperimentVariant('haiku-high');

    await withMockedClaudeParse(async () => {
      return {
        stop_reason: 'refusal',
        model: 'claude-haiku-5-5',
        content: [],
        parsed_output: {
          actions: [],
          decisions: [],
          risks: [],
          openQuestions: [],
        },
        usage: { input_tokens: 1, output_tokens: 1 },
      };
    }, async () => {
      await assert.rejects(
        () => analyzeTranscriptForExperiment('Hello', variant),
        (error) => {
          assert.equal(error.code, ERROR_CODES.CLAUDE_REFUSAL);
          assert.equal(error.details.usage.inputTokens, 1);
          return true;
        },
      );
    });
  });

  it('does not mark truncated responses as successful', async () => {
    const variant = resolveExperimentVariant('haiku-medium');

    await withMockedClaudeParse(async () => {
      return {
        stop_reason: 'max_tokens',
        model: 'claude-haiku-5-5',
        content: [{ type: 'thinking', thinking: '', signature: 'sig' }],
        parsed_output: null,
        usage: { input_tokens: 1, output_tokens: 8192 },
      };
    }, async () => {
      await assert.rejects(
        () => analyzeTranscriptForExperiment('Hello', variant),
        (error) => {
          assert.equal(error.code, ERROR_CODES.CLAUDE_MAX_TOKENS);
          assert.equal(error.details.usage.outputTokens, 8192);
          return true;
        },
      );
    });
  });

  it('does not mutate the shared anthropic client model default via experiment variants', () => {
    assert.equal(typeof anthropic.messages.parse, 'function');
    assert.equal(env.CLAUDE_MODEL, 'claude-haiku-5-5');
    assert.equal(resolveExperimentVariant('haiku-high').model, 'claude-haiku-5-5');
    assert.equal(resolveExperimentVariant('sonnet-baseline').model, 'claude-sonnet-5-5');
    assert.equal(env.CLAUDE_MODEL, 'claude-haiku-5-5');
  });
});
