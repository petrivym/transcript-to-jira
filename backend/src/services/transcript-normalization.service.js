import { TRANSCRIPT_MAX_LENGTH } from '../constants/transcript.js';
import { ERROR_MESSAGES } from '../constants/errors.js';
import { createValidationError } from '../errors/app-error.js';

/**
 * Normalize a raw transcript string into the canonical value for later Claude input.
 * Trimming is used only for emptiness checks; the returned string is otherwise unchanged.
 *
 * @param {string} rawTranscript
 * @returns {string}
 */
export const normalizeTranscript = (rawTranscript) => {
  if (typeof rawTranscript !== 'string') {
    throw createValidationError(ERROR_MESSAGES.TRANSCRIPT_MUST_BE_STRING);
  }

  if (rawTranscript.trim().length === 0) {
    throw createValidationError(ERROR_MESSAGES.TRANSCRIPT_MUST_NOT_BE_EMPTY);
  }

  if (rawTranscript.length > TRANSCRIPT_MAX_LENGTH) {
    throw createValidationError(
      `Transcript must be at most ${TRANSCRIPT_MAX_LENGTH} characters.`,
    );
  }

  return rawTranscript;
};
