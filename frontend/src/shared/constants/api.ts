export const DEFAULT_API_BASE_URL = 'http://localhost:3000';

export const API_PATHS = {
  MEETINGS_ANALYZE: '/api/meetings/analyze',
} as const;

export const API_ERROR_CODES = {
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export const API_ERROR_MESSAGES = {
  REQUEST_FAILED: 'Request failed.',
  UNEXPECTED_RESPONSE: 'Unexpected response from the server.',
} as const;
