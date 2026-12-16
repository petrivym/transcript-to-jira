import multer from 'multer';

import { ERROR_CODES, ERROR_MESSAGES } from '../constants/errors.js';
import {
  AppError,
  createPayloadTooLargeError,
  createValidationError,
} from '../errors/app-error.js';

/**
 * @param {unknown} err
 * @returns {AppError | null}
 */
const mapKnownErrors = (err) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return createPayloadTooLargeError(ERROR_MESSAGES.FILE_TOO_LARGE);
    }

    return createValidationError(err.message);
  }

  if (
    err &&
    typeof err === 'object' &&
    'type' in err &&
    err.type === 'entity.too.large'
  ) {
    return createPayloadTooLargeError(ERROR_MESSAGES.BODY_TOO_LARGE);
  }

  return null;
};

/**
 * Centralized Express error handler.
 *
 * @param {unknown} err
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const errorHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const mapped = mapKnownErrors(err);
  const appError = mapped ?? (err instanceof AppError ? err : null);

  if (!appError) {
    console.error(err);
  }

  const statusCode = appError?.statusCode ?? 500;
  const code = appError?.code ?? ERROR_CODES.INTERNAL_ERROR;
  const isProduction = process.env.NODE_ENV === 'production';
  const message = appError
    ? appError.message
    : isProduction
      ? ERROR_MESSAGES[ERROR_CODES.INTERNAL_ERROR]
      : err instanceof Error
        ? err.message
        : ERROR_MESSAGES[ERROR_CODES.INTERNAL_ERROR];

  /** @type {Record<string, unknown>} */
  const body = {
    error: {
      code,
      message,
    },
  };

  // Optional safe extras (usage/cost from completed AI stages). Never include secrets.
  if (
    appError?.details &&
    typeof appError.details === 'object' &&
    !Array.isArray(appError.details)
  ) {
    const {
      usage,
      cost,
      preValidation,
      usageBreakdown,
      costBreakdown,
      modelInfo,
    } = appError.details;
    if (usage != null) {
      body.usage = usage;
    }
    if (cost != null) {
      body.cost = cost;
    }
    if (preValidation != null) {
      body.preValidation = preValidation;
    }
    if (usageBreakdown != null) {
      body.usageBreakdown = usageBreakdown;
    }
    if (costBreakdown != null) {
      body.costBreakdown = costBreakdown;
    }
    if (modelInfo != null) {
      body.modelInfo = modelInfo;
    }
  }

  res.status(statusCode).json(body);
};
