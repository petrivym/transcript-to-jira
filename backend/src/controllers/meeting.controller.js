import { analyzeMeeting } from '../services/meeting-analysis.service.js';
import { analyzeMeetingSchema } from '../validators/meeting.schema.js';
import { AppError } from '../middleware/error-handler.js';

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const analyzeMeetingHandler = (req, res, next) => {
  try {
    const parsed = analyzeMeetingSchema.safeParse(req.body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const message = firstIssue?.message ?? 'Invalid request body.';
      throw new AppError(400, 'VALIDATION_ERROR', message);
    }

    const result = analyzeMeeting(parsed.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
