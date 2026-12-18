import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { APIError } from '@anthropic-ai/sdk';

import { anthropic } from '../../src/config/anthropic.js';
import {
  getClaudeModelLimits,
} from '../../src/config/claude-model-limits.js';
import { env } from '../../src/config/env.js';
import { AppError } from '../../src/errors/app-error.js';
import { mapAnthropicError } from '../../src/errors/map-anthropic-error.js';
import { assertRequestFitsContext } from '../../src/helpers/claude-context-budget.js';
import { withMockedClaudeParse } from '../helpers/mock-anthropic.js';
import {
  createEmptyAnalysis,
  createParseResponse,
} from '../helpers/mock-anthropic.js';
import { request } from '../helpers.js';

const params = (maxTokens = 32_768) => ({
  model: 'claude-haiku-5-5',
  max_tokens: maxTokens,
  system: 'system',
  messages: [{ role: 'user', content: 'Hello' }],
});

const withCountTokens = async (impl, run) => {
  const original = anthropic.messages.countTokens;
  anthropic.messages.countTokens = impl;
  try {
    return await run();
  } finally {
    anthropic.messages.countTokens = original;
  }
};

const silence = async (run) => {
  const info = console.info;
  const warn = console.warn;
  const logs = [];
  console.info = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  try {
    return { result: await run(), logs };
  } finally {
    console.info = info;
    console.warn = warn;
  }
};

describe('claude-haiku-5-5 limits', () => {
  it('uses the real 1M context window and 128K output cap', () => {
    assert.deepEqual(getClaudeModelLimits('claude-haiku-5-5'), {
      contextWindow: 1_000_000,
      maxOutputTokens: 128_000,
    });
    assert.equal(getClaudeModelLimits('unknown-model'), null);
  });

  it('keeps the configured output budget within the model cap', () => {
    assert.ok(env.CLAUDE_MAX_TOKENS <= 128_000);
  });
});

describe('assertRequestFitsContext', () => {
  it('counts the assembled request with the Token Counting API (no max_tokens) and logs it', async () => {
    let counted;
    const { result, logs } = await silence(() =>
      withCountTokens(
        async (p) => {
          counted = p;
          return { input_tokens: 250_000 };
        },
        () => assertRequestFitsContext(params()),
      ),
    );

    assert.equal(counted.max_tokens, undefined);
    assert.equal(counted.system, 'system');
    assert.deepEqual(counted.messages, [{ role: 'user', content: 'Hello' }]);
    assert.deepEqual(result, {
      inputTokens: 250_000,
      maxOutputTokens: 32_768,
      contextWindow: 1_000_000,
    });
    assert.match(logs[0], /"model":"claude-haiku-5-5"/);
    assert.match(logs[0], /"inputTokens":250000/);
    assert.match(logs[0], /"maxOutputTokens":32768/);
    assert.match(logs[0], /"contextWindow":1000000/);
  });

  it('accepts a transcript well above the old 200K-style limits', async () => {
    const { result } = await silence(() =>
      withCountTokens(
        async () => ({ input_tokens: 900_000 }),
        () => assertRequestFitsContext(params()),
      ),
    );
    assert.equal(result.inputTokens, 900_000);
  });

  it('reports actual counts and the available limit when it genuinely does not fit', async () => {
    await silence(() =>
      withCountTokens(
        async () => ({ input_tokens: 980_000 }),
        async () => {
          await assert.rejects(
            () => assertRequestFitsContext(params()),
            (error) => {
              assert.ok(error instanceof AppError);
              assert.equal(error.code, 'CLAUDE_CONTEXT_LENGTH');
              assert.equal(error.statusCode, 413);
              assert.match(error.message, /980,000 input tokens/);
              assert.match(error.message, /967,232 are available/);
              assert.match(error.message, /1,000,000-token context/);
              assert.match(error.message, /32,768 reserved/);
              return true;
            },
          );
        },
      ),
    );
  });

  it('does not block the analysis when token counting itself fails', async () => {
    const { result, logs } = await silence(() =>
      withCountTokens(
        async () => {
          throw new Error('offline');
        },
        () => assertRequestFitsContext(params()),
      ),
    );
    assert.equal(result, null);
    assert.match(logs[0], /Token counting failed/);
  });
});

describe('mapAnthropicError context detection', () => {
  const apiError = (message) =>
    new APIError(400, { message }, message, new Headers());
  const catchMapped = (error) => {
    try {
      mapAnthropicError(error);
    } catch (mapped) {
      return mapped;
    }
    return null;
  };

  it('does not report an oversized max_tokens as a context overflow', () => {
    const mapped = catchMapped(
      apiError(
        'max_tokens: 300000 > 128000, which is the maximum allowed number of output tokens for claude-haiku-5-5',
      ),
    );
    assert.equal(mapped.code, 'CLAUDE_API_ERROR');
    assert.match(mapped.message, /CLAUDE_MAX_TOKENS/);
  });

  it('reports real prompt overflow with the actual numbers', () => {
    const mapped = catchMapped(
      apiError('prompt is too long: 1050000 tokens > 1000000 maximum'),
    );
    assert.equal(mapped.code, 'CLAUDE_CONTEXT_LENGTH');
    assert.match(mapped.message, /1050000 tokens/);
    assert.match(mapped.message, /limit is 1000000/);
  });

  it('does not treat unrelated 400s mentioning tokens as context errors', () => {
    const mapped = catchMapped(apiError('invalid token in request field'));
    assert.equal(mapped.code, 'CLAUDE_API_ERROR');
  });
});

describe('analyze endpoint context pre-check', () => {
  it('returns 413 with actual counts and never calls the model or truncates', async () => {
    let parseCalls = 0;
    await silence(() =>
      withMockedClaudeParse(
        async () => {
          parseCalls += 1;
          return createParseResponse(createEmptyAnalysis());
        },
        () =>
          withCountTokens(
            async () => ({ input_tokens: 995_000 }),
            async () => {
              const response = await request({
                method: 'POST',
                path: '/api/meetings/analyze',
                body: { transcript: 'John: I will fix it by Friday.' },
              });
              assert.equal(response.status, 413);
              assert.equal(response.body.error.code, 'CLAUDE_CONTEXT_LENGTH');
              assert.match(response.body.error.message, /995,000 input tokens/);
            },
          ),
      ),
    );
    assert.equal(parseCalls, 0);
  });
});