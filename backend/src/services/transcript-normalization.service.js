import { TRANSCRIPT_MAX_LENGTH } from '../constants/transcript.js';
import { AppError } from '../middleware/error-handler.js';

/**
 * Normalize a raw transcript string into the canonical value for later Claude input.
 * Trimming is used only for emptiness checks; the returned string is otherwise unchanged.
 *
 * @param {string} rawTranscript
 * @returns {string}
 */
export const normalizeTranscript = (rawTranscript) => {
  if (typeof rawTranscript !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Transcript must be a string.');
  }

  if (rawTranscript.trim().length === 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Transcript must not be empty.',
    );
  }

  if (rawTranscript.length > TRANSCRIPT_MAX_LENGTH) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Transcript must be at most ${TRANSCRIPT_MAX_LENGTH} characters.`,
    );
  }

  return rawTranscript;
};
