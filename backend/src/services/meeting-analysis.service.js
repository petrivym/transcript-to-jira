import { AppError } from '../middleware/error-handler.js';

/**
 * Placeholder for future Claude-backed meeting analysis.
 * @param {{ transcript: string }} _payload
 * @returns {never}
 */
export const analyzeMeeting = (_payload) => {
  throw new AppError(
    501,
    'NOT_IMPLEMENTED',
    'Meeting analysis is not implemented yet.',
  );
};
