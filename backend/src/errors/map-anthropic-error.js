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

    const message = String(error.message ?? '').toLowerCase();
    const isContextLimit =
      error.status === 400 &&
      (message.includes('context') ||
        message.includes('too long') ||
        message.includes('token') ||
        message.includes('maximum'));

    if (isContextLimit) {
      throw createAppError(ERROR_CODES.CLAUDE_CONTEXT_LENGTH);
    }

    throw createAppError(ERROR_CODES.CLAUDE_API_ERROR);
  }

  console.error('Unexpected Claude integration error:', error?.name ?? error);
  throw createAppError(ERROR_CODES.CLAUDE_ANALYSIS_ERROR);
};
