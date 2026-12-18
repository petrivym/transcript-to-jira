import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
} from '@anthropic-ai/sdk';

import { ERROR_CODES, ERROR_MESSAGES } from '../constants/errors.js';
import { AppError, createAppError } from './app-error.js';

/**
 * Map Anthropic SDK failures to application errors.
 *
 * @param {unknown} error
 * @returns {never}
 */
export const mapAnthropicError = (error) => {
  if (error instanceof AppError) {
    throw error;
  }

  if (error instanceof AuthenticationError) {
    throw createAppError(ERROR_CODES.CLAUDE_AUTH_ERROR);
  }

  if (error instanceof APIConnectionTimeoutError) {
    throw createAppError(ERROR_CODES.CLAUDE_TIMEOUT);
  }

  if (error instanceof APIConnectionError) {
    throw createAppError(ERROR_CODES.CLAUDE_CONNECTION_ERROR);
  }

  if (error instanceof APIError) {
    if (error.status === 429) {
      throw createAppError(
        ERROR_CODES.CLAUDE_API_ERROR,
        ERROR_MESSAGES.CLAUDE_RATE_LIMIT,
        429,
      );
    }

    if (error.status === 404) {
      throw createAppError(
        ERROR_CODES.CLAUDE_API_ERROR,
        ERROR_MESSAGES.CLAUDE_MODEL_INVALID,
      );
    }

    const message = String(error.message ?? '');

    // Output budget above the model's cap ("max_tokens: 300000 > 128000, which
    // is the maximum allowed...") is a configuration problem, not an oversized
    // transcript, so it must not be reported as a context overflow.
    if (error.status === 400 && /max_tokens:\s*\d+\s*>\s*\d+/i.test(message)) {
      throw createAppError(
        ERROR_CODES.CLAUDE_API_ERROR,
        `Configured CLAUDE_MAX_TOKENS exceeds the model's maximum output tokens (${message}).`,
      );
    }

    // Real input overflow: "prompt is too long: 1050000 tokens > 1000000 maximum".
    if (
      error.status === 400 &&
      /prompt is too long|exceed(s|ed)? (the )?context (window|limit|length)/i.test(
        message,
      )
    ) {
      const counts = message.match(/(\d[\d,]*)\s*tokens?\s*>\s*(\d[\d,]*)/i);
      throw createAppError(
        ERROR_CODES.CLAUDE_CONTEXT_LENGTH,
        counts
          ? `Transcript exceeds the model context window: the request has ${counts[1]} tokens but the limit is ${counts[2]}.`
          : undefined,
      );
    }

    throw createAppError(ERROR_CODES.CLAUDE_API_ERROR);
  }

  console.error('Unexpected Claude integration error:', error?.name ?? error);
  throw createAppError(ERROR_CODES.CLAUDE_ANALYSIS_ERROR);
};
