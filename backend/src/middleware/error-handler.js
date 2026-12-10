import multer from 'multer';

export class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} code
   * @param {string} message
   */
  constructor(statusCode, code, message) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * @param {unknown} err
 * @returns {AppError | null}
 */
const mapKnownErrors = (err) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError(
        413,
        'PAYLOAD_TOO_LARGE',
        'Uploaded file exceeds the allowed size.',
      );
    }

    return new AppError(400, 'VALIDATION_ERROR', err.message);
  }

  if (
    err &&
    typeof err === 'object' &&
    'type' in err &&
    err.type === 'entity.too.large'
  ) {
    return new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'Request body exceeds the allowed size.',
    );
  }

  return null;
};

/**
 * @param {unknown} err
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 */
export const errorHandler = (err, _req, res, _next) => {
  const mapped = mapKnownErrors(err);
  const error = mapped ?? (err instanceof AppError ? err : null);

  if (error) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });
    return;
  }

  console.error(err);

  const isProduction = process.env.NODE_ENV === 'production';

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: isProduction
        ? 'An unexpected error occurred.'
        : err instanceof Error
          ? err.message
          : 'An unexpected error occurred.',
    },
  });
};
