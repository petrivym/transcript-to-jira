import {
  API_ERROR_CODES,
  API_ERROR_MESSAGES,
} from '../constants/api';
import { ApiError } from './apiError';
import type {
  AnalyzeErrorResponse,
  AnalyzeSuccessResponse,
  AnalyzeTranscriptResult,
  MeetingAnalysis,
} from './types';

export const parseApiError = async (response: Response): Promise<ApiError> => {
  let code: string = API_ERROR_CODES.INTERNAL_ERROR;
  let message: string = API_ERROR_MESSAGES.REQUEST_FAILED;

  try {
    const body = (await response.json()) as AnalyzeErrorResponse;
    if (body.error?.code) {
      code = body.error.code;
    }
    if (body.error?.message) {
      message = body.error.message;
    }
  } catch {
    // Keep defaults when the body is not JSON.
  }

  return new ApiError(response.status, code, message);
};

const isMeetingAnalysis = (value: unknown): value is MeetingAnalysis => {
  if (value == null || typeof value !== 'object') {
    return false;
  }

  const analysis = value as MeetingAnalysis;
  return (
    Array.isArray(analysis.actions) &&
    Array.isArray(analysis.decisions) &&
    Array.isArray(analysis.risks) &&
    Array.isArray(analysis.openQuestions)
  );
};

export const parseAnalyzeSuccess = async (
  response: Response,
): Promise<AnalyzeTranscriptResult> => {
  const body = (await response.json()) as AnalyzeSuccessResponse;

  if (
    !body?.success ||
    !body.data?.transcript ||
    !body.data.validation ||
    !body.data.usage ||
    !body.data.cost ||
    !isMeetingAnalysis(body.data.analysis)
  ) {
    throw new ApiError(
      response.status,
      API_ERROR_CODES.INTERNAL_ERROR,
      API_ERROR_MESSAGES.UNEXPECTED_RESPONSE,
    );
  }

  return body.data;
};
