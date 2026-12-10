import { createNotFoundError } from '../errors/app-error.js';

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
export const notFound = (req, _res, next) => {
  next(createNotFoundError(req.method, req.path));
};
