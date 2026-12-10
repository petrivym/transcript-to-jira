import { API_PATHS } from '../constants/api';
import { getApiBaseUrl } from '../api/config';
import { parseAnalyzeSuccess, parseApiError } from '../api/http';
import type { AnalyzeTranscriptResult } from '../api/types';

const getAnalyzeUrl = (): string =>
  `${getApiBaseUrl()}${API_PATHS.MEETINGS_ANALYZE}`;

export const analyzeTranscriptText = async (
  transcript: string,
): Promise<AnalyzeTranscriptResult> => {
  const response = await fetch(getAnalyzeUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ transcript }),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  return parseAnalyzeSuccess(response);
};

export const analyzeTranscriptFile = async (
  file: File,
): Promise<AnalyzeTranscriptResult> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(getAnalyzeUrl(), {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  return parseAnalyzeSuccess(response);
};
