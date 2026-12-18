import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { env } from '../../src/config/env.js';
import { buildClaudeTranscriptParseParams } from '../../src/helpers/build-claude-parse-params.js';
import { buildClaudeModelInfo } from '../../src/helpers/claude-model-info.js';
import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';
import { CLAUDE_ANALYSIS_REQUEST_TIMEOUT_MS } from '../../src/services/claude-analysis.service.js';

describe('Production Haiku 5.5 Medium configuration', () => {
  it('defaults main analysis to Haiku 5.5 with medium effort', () => {
    assert.equal(env.CLAUDE_MODEL, 'claude-haiku-5-5');
    assert.equal(env.CLAUDE_ANALYSIS_EFFORT, 'medium');
    assert.equal(env.CLAUDE_MAX_TOKENS, 32_768);
    assert.equal('CLAUDE_PREVALIDATION_MODEL' in env, false);
    assert.equal('CLAUDE_PREVALIDATION_MAX_TOKENS' in env, false);
  });

  it('builds main analysis params with adaptive thinking and structured output', () => {
    const params = buildClaudeTranscriptParseParams({
      model: env.CLAUDE_MODEL,
      maxTokens: env.CLAUDE_MAX_TOKENS,
      system: 'system',
      transcript: 'Hello',
      schema: AnalysisSchema,
      effort: env.CLAUDE_ANALYSIS_EFFORT,
      thinking: { type: 'adaptive' },
    });

    assert.equal(params.model, 'claude-haiku-5-5');
    assert.equal(params.max_tokens, 32_768);
    assert.equal(params.thinking.type, 'adaptive');
    assert.equal(params.output_config.effort, 'medium');
    assert.equal(params.output_config.format.type, 'json_schema');
    assert.equal(Object.prototype.hasOwnProperty.call(params, 'temperature'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(params, 'top_p'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(params, 'top_k'), false);
    assert.equal('budget_tokens' in (params.thinking ?? {}), false);
  });

  it('sets an explicit analysis request timeout for large max_tokens', () => {
    assert.equal(CLAUDE_ANALYSIS_REQUEST_TIMEOUT_MS, 20 * 60 * 1000);
    assert.ok(env.CLAUDE_MAX_TOKENS > 16_000);
  });

  it('builds modelInfo for the single analysis agent only', () => {
    const completed = buildClaudeModelInfo({
      analysisModelId: 'claude-haiku-5-5',
      analysisEffort: 'medium',
      analysisStatus: 'completed',
    });
    assert.deepEqual(Object.keys(completed), ['analysis']);
    assert.equal(completed.analysis.status, 'completed');
    assert.equal(completed.analysis.effort, 'medium');

    const failed = buildClaudeModelInfo({
      analysisModelId: 'claude-haiku-5-5',
      analysisEffort: 'medium',
      analysisStatus: 'failed',
    });
    assert.equal(failed.analysis.status, 'failed');
  });
});