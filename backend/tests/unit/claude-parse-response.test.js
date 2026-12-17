import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ERROR_CODES } from '../../src/constants/errors.js';
import { AppError } from '../../src/errors/app-error.js';
import {
  finalizeClaudeParseResponse,
  hasUsableClaudeUsage,
  measureClaudeParseUsage,
} from '../../src/helpers/claude-parse-response.js';

describe('claude-parse-response usage-before-validate', () => {
  it('extracts usage before refusal validation', () => {
    const response = {
      stop_reason: 'refusal',
      model: 'claude-sonnet-5-5',
      parsed_output: {
        actions: [],
        decisions: [],
        risks: [],
        openQuestions: [],
      },

      usage: { input_tokens: 100, output_tokens: 20 },
    };

    assert.equal(hasUsableClaudeUsage(response), true);

    try {
      finalizeClaudeParseResponse(response, 'claude-sonnet-5-5');
      assert.fail('expected refusal error');
    } catch (error) {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, ERROR_CODES.CLAUDE_REFUSAL);
      assert.equal(error.details.usage.inputTokens, 100);
      assert.equal(error.details.usage.outputTokens, 20);
      assert.equal(error.details.cost.currency, 'USD');
      assert.notEqual(error.details.cost.amount, null);
    }
  });

  it('preserves usage on max_tokens', () => {
    const response = {
      stop_reason: 'max_tokens',
      model: 'claude-sonnet-5-5',
      parsed_output: null,
      usage: { input_tokens: 50, output_tokens: 8192 },
    };

    try {
      finalizeClaudeParseResponse(response, 'claude-sonnet-5-5');
      assert.fail('expected max_tokens error');
    } catch (error) {
      assert.equal(error.code, ERROR_CODES.CLAUDE_MAX_TOKENS);
      assert.equal(error.details.usage.outputTokens, 8192);
      assert.ok(error.details.cost.amount > 0);
    }
  });

  it('preserves usage when parsed_output is null', () => {
    const response = {
      stop_reason: 'end_turn',
      model: 'claude-haiku-5-5',
      parsed_output: null,
      usage: { input_tokens: 10, output_tokens: 5 },
    };

    try {
      finalizeClaudeParseResponse(response, 'claude-haiku-5-5');
      assert.fail('expected parse error');
    } catch (error) {
      assert.equal(error.code, ERROR_CODES.CLAUDE_PARSE_ERROR);
      assert.equal(error.details.usage.inputTokens, 10);
    }
  });

  it('returns usage on successful parse', () => {
    const response = {
      stop_reason: 'end_turn',
      model: 'claude-sonnet-5-5',
      parsed_output: { ok: true },
      usage: { input_tokens: 12, output_tokens: 8 },
    };

    const measured = finalizeClaudeParseResponse(response, 'claude-sonnet-5-5');
    assert.equal(measured.usage.inputTokens, 12);
    assert.equal(measured.usage.outputTokens, 8);
    assert.equal(measured.cost.status, 'complete');
  });

  it('handles missing usage safely without inventing tokens', () => {
    const response = {
      stop_reason: 'refusal',
      model: 'claude-sonnet-5-5',
      parsed_output: null,
    };

    assert.equal(hasUsableClaudeUsage(response), false);
    const measured = measureClaudeParseUsage(response, 'claude-sonnet-5-5');
    assert.equal(measured.usage, null);
    assert.equal(measured.cost, null);

    try {
      finalizeClaudeParseResponse(response, 'claude-sonnet-5-5');
      assert.fail('expected refusal');
    } catch (error) {
      assert.equal(error.code, ERROR_CODES.CLAUDE_REFUSAL);
      assert.equal(error.details, undefined);
    }
  });
});
