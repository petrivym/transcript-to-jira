export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  CLAUDE_AUTH_ERROR: 'CLAUDE_AUTH_ERROR',
  CLAUDE_TIMEOUT: 'CLAUDE_TIMEOUT',
  CLAUDE_CONNECTION_ERROR: 'CLAUDE_CONNECTION_ERROR',
  CLAUDE_API_ERROR: 'CLAUDE_API_ERROR',
  CLAUDE_ANALYSIS_ERROR: 'CLAUDE_ANALYSIS_ERROR',
  CLAUDE_REFUSAL: 'CLAUDE_REFUSAL',
  CLAUDE_MAX_TOKENS: 'CLAUDE_MAX_TOKENS',
  CLAUDE_PARSE_ERROR: 'CLAUDE_PARSE_ERROR',
  CLAUDE_CONTEXT_LENGTH: 'CLAUDE_CONTEXT_LENGTH',
  TRANSCRIPT_NOT_CONVERSATION: 'TRANSCRIPT_NOT_CONVERSATION',
  JIRA_NOT_CONFIGURED: 'JIRA_NOT_CONFIGURED',
  JIRA_AUTH_ERROR: 'JIRA_AUTH_ERROR',
  JIRA_FORBIDDEN: 'JIRA_FORBIDDEN',
  JIRA_CONNECTION_ERROR: 'JIRA_CONNECTION_ERROR',
  JIRA_API_ERROR: 'JIRA_API_ERROR',
};

export const ERROR_STATUS = {
  [ERROR_CODES.VALIDATION_ERROR]: 400,
  [ERROR_CODES.UNSUPPORTED_MEDIA_TYPE]: 415,
  [ERROR_CODES.PAYLOAD_TOO_LARGE]: 413,
  [ERROR_CODES.NOT_FOUND]: 404,
  [ERROR_CODES.INTERNAL_ERROR]: 500,
  [ERROR_CODES.CLAUDE_AUTH_ERROR]: 500,
  [ERROR_CODES.CLAUDE_TIMEOUT]: 504,
  [ERROR_CODES.CLAUDE_CONNECTION_ERROR]: 502,
  [ERROR_CODES.CLAUDE_API_ERROR]: 502,
  [ERROR_CODES.CLAUDE_ANALYSIS_ERROR]: 500,
  [ERROR_CODES.CLAUDE_REFUSAL]: 422,
  [ERROR_CODES.CLAUDE_MAX_TOKENS]: 422,
  [ERROR_CODES.CLAUDE_PARSE_ERROR]: 502,
  [ERROR_CODES.CLAUDE_CONTEXT_LENGTH]: 413,
  [ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION]: 422,
  [ERROR_CODES.JIRA_NOT_CONFIGURED]: 503,
  [ERROR_CODES.JIRA_AUTH_ERROR]: 401,
  [ERROR_CODES.JIRA_FORBIDDEN]: 403,
  [ERROR_CODES.JIRA_CONNECTION_ERROR]: 502,
  [ERROR_CODES.JIRA_API_ERROR]: 502,
};

export const ERROR_MESSAGES = {
  [ERROR_CODES.VALIDATION_ERROR]: 'Invalid request.',
  [ERROR_CODES.UNSUPPORTED_MEDIA_TYPE]:
    'Unsupported Content-Type. Use application/json or multipart/form-data.',
  [ERROR_CODES.PAYLOAD_TOO_LARGE]: 'Request payload exceeds the allowed size.',
  [ERROR_CODES.NOT_FOUND]: 'Route not found.',
  [ERROR_CODES.INTERNAL_ERROR]: 'An unexpected error occurred.',
  [ERROR_CODES.CLAUDE_AUTH_ERROR]: 'Claude authentication failed.',
  [ERROR_CODES.CLAUDE_TIMEOUT]: 'Claude request timed out. Please try again.',
  [ERROR_CODES.CLAUDE_CONNECTION_ERROR]:
    'Unable to reach the Claude API. Please try again.',
  [ERROR_CODES.CLAUDE_API_ERROR]: 'Claude API request failed.',
  [ERROR_CODES.CLAUDE_ANALYSIS_ERROR]:
    'Failed to analyze the transcript with Claude.',
  [ERROR_CODES.CLAUDE_REFUSAL]: 'Claude refused to analyze the transcript.',
  [ERROR_CODES.CLAUDE_MAX_TOKENS]:
    'Claude response was truncated before analysis completed.',
  [ERROR_CODES.CLAUDE_PARSE_ERROR]:
    'Claude did not return a structured analysis result.',
  [ERROR_CODES.CLAUDE_CONTEXT_LENGTH]:
    'Transcript exceeds the model context window and cannot be analyzed as a whole.',
  [ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION]:
    'The provided text does not appear to be a valid conversation or meeting transcript. Please provide a transcript containing meaningful dialogue.',
  [ERROR_CODES.JIRA_NOT_CONFIGURED]:
    'Jira is not configured. Set JIRA_BASE_URL, JIRA_EMAIL, and JIRA_API_TOKEN.',
  [ERROR_CODES.JIRA_AUTH_ERROR]:
    'Jira authentication failed. Check the email and API token.',
  [ERROR_CODES.JIRA_FORBIDDEN]:
    'Jira access was denied. The account may lack required permissions.',
  [ERROR_CODES.JIRA_CONNECTION_ERROR]:
    'Unable to reach Jira. Check the base URL and network connection.',
  [ERROR_CODES.JIRA_API_ERROR]:
    'Jira returned an unexpected response. Please try again.',
  TRANSCRIPT_MUST_BE_STRING: 'Transcript must be a string.',
  TRANSCRIPT_MUST_NOT_BE_EMPTY: 'Transcript must not be empty.',
  TRANSCRIPT_FILE_REQUIRED: 'Transcript file is required.',
  TRANSCRIPT_INVALID_UTF8: 'Uploaded file must be valid UTF-8 text.',
  ONLY_TXT_SUPPORTED: 'Only .txt files are supported.',
  FILE_TOO_LARGE: 'Uploaded file exceeds the allowed size.',
  BODY_TOO_LARGE: 'Request body exceeds the allowed size.',
  CLAUDE_RATE_LIMIT: 'Claude API rate limit exceeded. Please try again later.',
  CLAUDE_MODEL_INVALID: 'Claude model configuration is invalid.',
};

/**
 * @param {keyof typeof ERROR_CODES | string} code
 * @returns {number}
 */
export const getErrorStatus = (code) =>
  ERROR_STATUS[code] ?? ERROR_STATUS[ERROR_CODES.INTERNAL_ERROR];

/**
 * @param {keyof typeof ERROR_CODES | string} code
 * @returns {string}
 */
export const getErrorMessage = (code) =>
  ERROR_MESSAGES[code] ?? ERROR_MESSAGES[ERROR_CODES.INTERNAL_ERROR];
