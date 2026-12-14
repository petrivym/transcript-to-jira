import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';

const JIRA_PAGE_SIZE = 50;
const JIRA_MAX_PAGES = 20;
const PROJECT_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,49}$/;

/** @type {typeof fetch} */
let jiraFetch = globalThis.fetch.bind(globalThis);

/**
 * @returns {{
 *   baseUrl: string | undefined,
 *   email: string | undefined,
 *   apiToken: string | undefined,
 * }}
 */
let readJiraEnvConfig = () => ({
  baseUrl: env.JIRA_BASE_URL,
  email: env.JIRA_EMAIL,
  apiToken: env.JIRA_API_TOKEN,
});

/**
 * Replace the HTTP client used for Jira calls (tests).
 *
 * @param {typeof fetch} implementation
 * @param {() => Promise<void>} run
 * @returns {Promise<void>}
 */
export const withJiraFetch = async (implementation, run) => {
  const previous = jiraFetch;
  jiraFetch = implementation;
  try {
    await run();
  } finally {
    jiraFetch = previous;
  }
};

/**
 * Replace env-backed Jira credentials for the duration of a callback (tests).
 *
 * @param {{
 *   baseUrl?: string,
 *   email?: string,
 *   apiToken?: string,
 * }} config
 * @param {() => Promise<void>} run
 * @returns {Promise<void>}
 */
export const withJiraConfig = async (config, run) => {
  const previous = readJiraEnvConfig;
  readJiraEnvConfig = () => ({
    baseUrl: config.baseUrl,
    email: config.email,
    apiToken: config.apiToken,
  });
  try {
    await run();
  } finally {
    readJiraEnvConfig = previous;
  }
};

/**
 * @param {{
 *   baseUrl?: string,
 *   email?: string,
 *   apiToken?: string,
 * }} [config]
 * @returns {{ baseUrl: string, email: string, apiToken: string } | null}
 */
const resolveJiraConfig = (config) => {
  const source = config ?? readJiraEnvConfig();
  const baseUrl = source.baseUrl;
  const email = source.email;
  const apiToken = source.apiToken;

  if (!baseUrl || !email || !apiToken) {
    return null;
  }

  return { baseUrl, email, apiToken };
};

/**
 * @param {string} baseUrl
 * @returns {string}
 */
const normalizeJiraBaseUrl = (baseUrl) => baseUrl.replace(/\/+$/, '');

/**
 * Execute an authenticated GET request against Jira Cloud REST API v3.
 * Never logs credentials.
 *
 * @param {string} path
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 *   notFoundMessage?: string,
 * }} [options]
 * @returns {Promise<unknown>}
 */
const fetchJiraJson = async (path, options = {}) => {
  const resolved = resolveJiraConfig(options.config);
  if (!resolved) {
    throw createAppError(ERROR_CODES.JIRA_NOT_CONFIGURED);
  }

  const url = `${normalizeJiraBaseUrl(resolved.baseUrl)}${path}`;
  const authorization = `Basic ${Buffer.from(
    `${resolved.email}:${resolved.apiToken}`,
    'utf8',
  ).toString('base64')}`;

  /** @type {Response} */
  let response;
  try {
    response = await jiraFetch(url, {
      method: 'GET',
      headers: {
        Authorization: authorization,
        Accept: 'application/json',
      },
    });
  } catch {
    throw createAppError(ERROR_CODES.JIRA_CONNECTION_ERROR);
  }

  if (response.status === 401) {
    throw createAppError(ERROR_CODES.JIRA_AUTH_ERROR);
  }

  if (response.status === 403) {
    throw createAppError(ERROR_CODES.JIRA_FORBIDDEN);
  }

  if (response.status === 404 && options.notFoundMessage) {
    throw createAppError(ERROR_CODES.NOT_FOUND, options.notFoundMessage);
  }

  if (!response.ok) {
    throw createAppError(ERROR_CODES.JIRA_API_ERROR);
  }

  try {
    return await response.json();
  } catch {
    throw createAppError(ERROR_CODES.JIRA_API_ERROR);
  }
};

/**
 * Test connectivity to Jira Cloud via GET /rest/api/3/myself.
 * Builds Basic Auth on the server only. Never logs credentials.
 *
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 * }} [options]
 * @returns {Promise<{ connected: true, user: { displayName: string } }>}
 */
export const testJiraConnection = async (options = {}) => {
  const payload = await fetchJiraJson('/rest/api/3/myself', options);

  const displayName =
    payload &&
    typeof payload === 'object' &&
    'displayName' in payload &&
    typeof payload.displayName === 'string'
      ? payload.displayName.trim()
      : '';

  if (!displayName) {
    throw createAppError(ERROR_CODES.JIRA_API_ERROR);
  }

  return {
    connected: true,
    user: {
      displayName,
    },
  };
};

/**
 * Retrieve accessible Jira projects with pagination via GET /rest/api/3/project/search.
 *
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 * }} [options]
 * @returns {Promise<{ projects: Array<{ id: string, key: string, name: string }> }>}
 */
export const getJiraProjects = async (options = {}) => {
  /** @type {Array<{ id: string, key: string, name: string }>} */
  const projects = [];
  let startAt = 0;

  for (let page = 0; page < JIRA_MAX_PAGES; page += 1) {
    const payload = await fetchJiraJson(
      `/rest/api/3/project/search?startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
      options,
    );

    if (
      !payload ||
      typeof payload !== 'object' ||
      !('values' in payload) ||
      !Array.isArray(payload.values)
    ) {
      throw createAppError(ERROR_CODES.JIRA_API_ERROR);
    }

    for (const item of payload.values) {
      if (!item || typeof item !== 'object') {
        throw createAppError(ERROR_CODES.JIRA_API_ERROR);
      }

      const id =
        typeof item.id === 'string' || typeof item.id === 'number'
          ? String(item.id).trim()
          : '';
      const key = typeof item.key === 'string' ? item.key.trim() : '';
      const name = typeof item.name === 'string' ? item.name.trim() : '';

      if (!id || !key || !name) {
        throw createAppError(ERROR_CODES.JIRA_API_ERROR);
      }

      projects.push({ id, key, name });
    }

    const isLast =
      'isLast' in payload && typeof payload.isLast === 'boolean'
        ? payload.isLast
        : true;
    const total =
      'total' in payload && typeof payload.total === 'number'
        ? payload.total
        : null;

    startAt += payload.values.length;

    if (
      isLast ||
      payload.values.length === 0 ||
      (total !== null && startAt >= total)
    ) {
      break;
    }
  }

  return { projects };
};

/**
 * Retrieve creatable issue types for a specific Jira project via
 * GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes.
 *
 * @param {string} projectKey
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 * }} [options]
 * @returns {Promise<{
 *   issueTypes: Array<{
 *     id: string,
 *     name: string,
 *     description: string,
 *     subtask: boolean,
 *   }>
 * }>}
 */
export const getJiraProjectIssueTypes = async (projectKey, options = {}) => {
  const normalizedKey =
    typeof projectKey === 'string' ? projectKey.trim() : '';

  if (!normalizedKey || !PROJECT_KEY_PATTERN.test(normalizedKey)) {
    throw createAppError(
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid Jira project key.',
    );
  }

  /** @type {Array<{ id: string, name: string, description: string, subtask: boolean }>} */
  const issueTypes = [];
  let startAt = 0;

  for (let page = 0; page < JIRA_MAX_PAGES; page += 1) {
    const payload = await fetchJiraJson(
      `/rest/api/3/issue/createmeta/${encodeURIComponent(normalizedKey)}/issuetypes?startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
      {
        ...options,
        notFoundMessage: `Jira project "${normalizedKey}" was not found.`,
      },
    );

    if (!payload || typeof payload !== 'object') {
      throw createAppError(ERROR_CODES.JIRA_API_ERROR);
    }

    const rawList =
      'issueTypes' in payload && Array.isArray(payload.issueTypes)
        ? payload.issueTypes
        : 'values' in payload && Array.isArray(payload.values)
          ? payload.values
          : null;

    if (!rawList) {
      throw createAppError(ERROR_CODES.JIRA_API_ERROR);
    }

    for (const item of rawList) {
      if (!item || typeof item !== 'object') {
        throw createAppError(ERROR_CODES.JIRA_API_ERROR);
      }

      const id =
        typeof item.id === 'string' || typeof item.id === 'number'
          ? String(item.id).trim()
          : '';
      const name = typeof item.name === 'string' ? item.name.trim() : '';

      if (!id || !name) {
        throw createAppError(ERROR_CODES.JIRA_API_ERROR);
      }

      issueTypes.push({
        id,
        name,
        description:
          typeof item.description === 'string' ? item.description.trim() : '',
        subtask: Boolean(item.subtask),
      });
    }

    const total =
      'total' in payload && typeof payload.total === 'number'
        ? payload.total
        : null;
    const isLast =
      'isLast' in payload && typeof payload.isLast === 'boolean'
        ? payload.isLast
        : total === null;

    startAt += rawList.length;

    if (
      isLast ||
      rawList.length === 0 ||
      (total !== null && startAt >= total)
    ) {
      break;
    }
  }

  return { issueTypes };
};
