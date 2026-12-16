import {
  ERROR_CODES,
  getErrorMessage,
  getErrorStatus,
} from '../constants/errors.js';

export class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} code
   * @param {string} message
   * @param {Record<string, unknown> | undefined} [details]
   */
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * Create an application error from a known error code.
 *
 * @param {string} code
 * @param {string} [message]
 * @param {number} [statusCode]
 * @param {Record<string, unknown>} [details]
 * @returns {AppError}
 */
export const createAppError = (code, message, statusCode, details) =>
  new AppError(
    statusCode ?? getErrorStatus(code),
    code,
    message ?? getErrorMessage(code),
    details,
  );

/**
 * @param {string} [message]
 * @returns {AppError}
 */
export const createValidationError = (message) =>
  createAppError(ERROR_CODES.VALIDATION_ERROR, message);

/**
 * @param {string} [message]
 * @returns {AppError}
 */
export const createUnsupportedMediaTypeError = (message) =>
  createAppError(ERROR_CODES.UNSUPPORTED_MEDIA_TYPE, message);

/**
 * @param {string} [message]
 * @returns {AppError}
 */
export const createPayloadTooLargeError = (message) =>
  createAppError(ERROR_CODES.PAYLOAD_TOO_LARGE, message);

/**
 * @param {string} method
 * @param {string} path
 * @returns {AppError}
 */
export const createNotFoundError = (method, path) =>
  createAppError(
    ERROR_CODES.NOT_FOUND,
    `Route not found: ${method} ${path}`,
  );
