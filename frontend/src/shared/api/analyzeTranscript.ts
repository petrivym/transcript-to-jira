import { ApiError } from './apiError';
import { getApiBaseUrl } from './config';

export interface AnalyzeTranscriptResult {
  transcript: string;
  source: 'text' | 'file';
  characterCount: number;
}

interface AnalyzeSuccessResponse {
  success: true;
  data: AnalyzeTranscriptResult;
}

interface AnalyzeErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

const ANALYZE_PATH = '/api/meetings/analyze';

const parseError = async (response: Response): Promise<ApiError> => {
  let code = 'INTERNAL_ERROR';
  let message = 'Request failed.';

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

const parseSuccess = async (
  response: Response,
): Promise<AnalyzeTranscriptResult> => {
  const body = (await response.json()) as AnalyzeSuccessResponse;

  if (!body?.success || !body.data?.transcript) {
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      'Unexpected response from the server.',
    );
  }

  return body.data;
};

export const analyzeTranscriptText = async (
  transcript: string,
): Promise<AnalyzeTranscriptResult> => {
  const response = await fetch(`${getApiBaseUrl()}${ANALYZE_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ transcript }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  return parseSuccess(response);
};

export const analyzeTranscriptFile = async (
  file: File,
): Promise<AnalyzeTranscriptResult> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${getApiBaseUrl()}${ANALYZE_PATH}`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  return parseSuccess(response);
};
