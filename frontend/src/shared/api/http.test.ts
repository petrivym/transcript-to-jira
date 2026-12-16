import { describe, expect, it } from 'vitest';
import { ApiError } from './apiError';
import { parseApiError } from './http';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('parseApiError', () => {
  it('parses a basic error with only code and message', async () => {
    const error = await parseApiError(
      jsonResponse(500, {
        error: { code: 'INTERNAL_ERROR', message: 'Something broke' },
      }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.message).toBe('Something broke');
    expect(error.usage).toBeUndefined();
    expect(error.cost).toBeUndefined();
    expect(error.hasAiUsage).toBe(false);
  });

  it('parses an error containing usage and cost', async () => {
    const error = await parseApiError(
      jsonResponse(504, {
        error: { code: 'CLAUDE_TIMEOUT', message: 'Timed out' },
        usage: {
          model: 'claude-haiku-5-5',
          inputTokens: 30,
          uncachedInputTokens: 30,
          outputTokens: 5,
          cacheCreationInputTokens: 0,
          cacheReadInputTokens: 0,
          totalInputTokens: 30,
          totalTokens: 35,
        },
        cost: {
          amount: 0.00001,
          currency: 'USD',
          isEstimated: true,
          status: 'complete',
        },
      }),
    );

    expect(error.code).toBe('CLAUDE_TIMEOUT');
    expect(error.usage?.inputTokens).toBe(30);
    expect(error.cost?.amount).toBe(0.00001);
    expect(error.hasAiUsage).toBe(true);
  });

  it('parses partial usage breakdowns', async () => {
    const error = await parseApiError(
      jsonResponse(502, {
        error: { code: 'CLAUDE_CONNECTION_ERROR', message: 'Offline' },
        usage: {
          model: 'claude-haiku-5-5',
          inputTokens: 10,
          uncachedInputTokens: 10,
          outputTokens: 2,
          cacheCreationInputTokens: 0,
          cacheReadInputTokens: 0,
          totalInputTokens: 10,
          totalTokens: 12,
        },
        usageBreakdown: {
          preValidation: {
            model: 'claude-haiku-5-5',
            inputTokens: 10,
            uncachedInputTokens: 10,
            outputTokens: 2,
            cacheCreationInputTokens: 0,
            cacheReadInputTokens: 0,
            totalInputTokens: 10,
            totalTokens: 12,
          },
          analysis: null,
        },
        costBreakdown: {
          preValidation: {
            amount: 0.000002,
            currency: 'USD',
            isEstimated: true,
            status: 'complete',
          },
          analysis: null,
        },
      }),
    );

    expect(error.usageBreakdown?.preValidation?.inputTokens).toBe(10);
    expect(error.usageBreakdown?.analysis).toBeNull();
    expect(error.costBreakdown?.analysis).toBeNull();
  });

  it('parses a pre-validation rejection with Haiku usage', async () => {
    const error = await parseApiError(
      jsonResponse(422, {
        error: {
          code: 'TRANSCRIPT_NOT_CONVERSATION',
          message: 'Not a conversation',
        },
        usage: {
          model: 'claude-haiku-5-5',
          inputTokens: 9,
          uncachedInputTokens: 9,
          outputTokens: 3,
          cacheCreationInputTokens: 0,
          cacheReadInputTokens: 0,
          totalInputTokens: 9,
          totalTokens: 12,
        },
        cost: {
          amount: 0.000002,
          currency: 'USD',
          isEstimated: true,
          status: 'complete',
        },
        preValidation: { status: 'invalid', reason: 'noise' },
        modelInfo: {
          preValidation: {
            modelId: 'claude-haiku-5-5',
            status: 'completed',
          },
          analysis: {
            modelId: 'claude-haiku-5-5',
            effort: 'medium',
            status: 'not_started',
          },
        },
      }),
    );

    expect(error.code).toBe('TRANSCRIPT_NOT_CONVERSATION');
    expect(error.preValidation?.status).toBe('invalid');
    expect(error.usage?.model).toBe('claude-haiku-5-5');
    expect(error.modelInfo?.analysis.status).toBe('not_started');
    expect(error.modelInfo?.analysis.effort).toBe('medium');
  });
});
