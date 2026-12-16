import { processTranscriptInput } from '../services/meeting-analysis.service.js';
import { analyzeMeetingSchema } from '../validators/meeting.schema.js';
import { ERROR_MESSAGES } from '../constants/errors.js';
import {
  createUnsupportedMediaTypeError,
  createValidationError,
} from '../errors/app-error.js';
import { uploadTranscriptFile } from '../middleware/upload.js';

const UTF8_BOM = '\uFEFF';

/**
 * @param {string | undefined} contentType
 * @returns {'json' | 'multipart' | 'unsupported'}
 */
const resolveContentType = (contentType) => {
  if (!contentType) {
    return 'unsupported';
  }

  const mediaType = contentType.split(';')[0]?.trim().toLowerCase();

  if (mediaType === 'application/json') {
    return 'json';
  }

  if (mediaType === 'multipart/form-data') {
    return 'multipart';
  }

  return 'unsupported';
};

/**
 * @param {string} fileName
 * @returns {boolean}
 */
const hasTxtExtension = (fileName) => /\.txt$/i.test(fileName);

/**
 * @param {Buffer} buffer
 * @returns {string}
 */
const decodeUtf8Buffer = (buffer) => {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let text = decoder.decode(buffer);

    if (text.startsWith(UTF8_BOM)) {
      text = text.slice(UTF8_BOM.length);
    }

    return text;
  } catch {
    throw createValidationError(ERROR_MESSAGES.TRANSCRIPT_INVALID_UTF8);
  }
};

/**
 * @param {import('express').Request} req
 * @returns {{ transcript: string, source: 'text' }}
 */
const parseJsonTranscript = (req) => {
  const parsed = analyzeMeetingSchema.safeParse(req.body);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const message = firstIssue?.message ?? ERROR_MESSAGES.VALIDATION_ERROR;
    throw createValidationError(message);
  }

  return {
    transcript: parsed.data.transcript,
    source: 'text',
  };
};

/**
 * @param {import('express').Request} req
 * @returns {{ transcript: string, source: 'file' }}
 */
const parseFileTranscript = (req) => {
  if (!req.file) {
    throw createValidationError(ERROR_MESSAGES.TRANSCRIPT_FILE_REQUIRED);
  }

  if (!hasTxtExtension(req.file.originalname ?? '')) {
    throw createUnsupportedMediaTypeError(ERROR_MESSAGES.ONLY_TXT_SUPPORTED);
  }

  const transcript = decodeUtf8Buffer(req.file.buffer);

  return {
    transcript,
    source: 'file',
  };
};

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
const runUpload = (req, res) =>
  new Promise((resolve, reject) => {
    uploadTranscriptFile(req, res, (error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const analyzeMeetingHandler = async (req, res) => {
  const contentTypeKind = resolveContentType(req.headers['content-type']);

  if (contentTypeKind === 'unsupported') {
    throw createUnsupportedMediaTypeError();
  }

  let payload;

  if (contentTypeKind === 'json') {
    payload = parseJsonTranscript(req);
  } else {
    await runUpload(req, res);
    payload = parseFileTranscript(req);
  }

  const result = await processTranscriptInput(payload);
  res.status(200).json(result);
};
