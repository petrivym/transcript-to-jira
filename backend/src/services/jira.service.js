import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';

const JIRA_PAGE_SIZE = 50;
const JIRA_MAX_PAGES = 20;
const PROJECT_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,49}$/;
const BOARD_ID_PATTERN = /^\d+$/;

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
  projectKey: env.JIRA_PROJECT_KEY,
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

  const preferredProjectKey =
    (options.config?.projectKey ?? readJiraEnvConfig().projectKey ?? '')
      .trim()
      .toUpperCase();

  if (preferredProjectKey) {
    const matchIndex = projects.findIndex(
      (project) => project.key.toUpperCase() === preferredProjectKey,
    );
    if (matchIndex > 0) {
      const [preferred] = projects.splice(matchIndex, 1);
      projects.unshift(preferred);
    }
  }

  return { projects };
};

/**
 * Retrieve accessible Jira Software boards via GET /rest/agile/1.0/board.
 *
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 * }} [options]
 * @returns {Promise<{
 *   boards: Array<{
 *     id: string,
 *     name: string,
 *     type: string,
 *     project: { id: string, key: string, name: string } | null,
 *   }>
 * }>}
 */
export const getJiraBoards = async (options = {}) => {
  /**
   * @type {Array<{
   *   id: string,
   *   name: string,
   *   type: string,
   *   project: { id: string, key: string, name: string } | null,
   * }>}
   */
  const boards = [];
  let startAt = 0;

  for (let page = 0; page < JIRA_MAX_PAGES; page += 1) {
    const payload = await fetchJiraJson(
      `/rest/agile/1.0/board?startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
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
      const name = typeof item.name === 'string' ? item.name.trim() : '';

      if (!id || !name) {
        throw createAppError(ERROR_CODES.JIRA_API_ERROR);
      }

      const type = typeof item.type === 'string' ? item.type.trim() : '';
      const location =
        'location' in item && item.location && typeof item.location === 'object'
          ? item.location
          : null;
      const locationKey =
        location &&
        'projectKey' in location &&
        typeof location.projectKey === 'string'
          ? location.projectKey.trim()
          : '';

      const project = locationKey
        ? {
            id:
              location &&
              'projectId' in location &&
              (typeof location.projectId === 'string' ||
                typeof location.projectId === 'number')
                ? String(location.projectId).trim()
                : '',
            key: locationKey,
            name:
              location &&
              'projectName' in location &&
              typeof location.projectName === 'string' &&
              location.projectName.trim()
                ? location.projectName.trim()
                : location &&
                    'displayName' in location &&
                    typeof location.displayName === 'string' &&
                    location.displayName.trim()
                  ? location.displayName.trim()
                  : locationKey,
          }
        : null;

      boards.push({ id, name, type, project });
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

  return { boards };
};

/**
 * Retrieve projects associated with a Jira board via
 * GET /rest/agile/1.0/board/{boardId}/project.
 *
 * @param {string} boardId
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 * }} [options]
 * @returns {Promise<{ projects: Array<{ id: string, key: string, name: string }> }>}
 */
export const getJiraBoardProjects = async (boardId, options = {}) => {
  const normalizedId = typeof boardId === 'string' ? boardId.trim() : '';

  if (!normalizedId || !BOARD_ID_PATTERN.test(normalizedId)) {
    throw createAppError(
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid Jira board ID.',
    );
  }

  /** @type {Array<{ id: string, key: string, name: string }>} */
  const projects = [];
  let startAt = 0;

  for (let page = 0; page < JIRA_MAX_PAGES; page += 1) {
    const payload = await fetchJiraJson(
      `/rest/agile/1.0/board/${encodeURIComponent(normalizedId)}/project?startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
      {
        ...options,
        notFoundMessage: `Jira board "${normalizedId}" was not found.`,
      },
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

/**
 * Convert plain text into Atlassian Document Format (ADF).
 *
 * @param {string | null | undefined} text
 * @returns {{
 *   type: 'doc',
 *   version: 1,
 *   content: Array<{ type: 'paragraph', content: Array<Record<string, unknown>> }>,
 * } | undefined}
 */
export const textToAdf = (text) => {
  const normalized = typeof text === 'string' ? text.trim() : '';
  if (!normalized) {
    return undefined;
  }

  const paragraphs = normalized.split(/\r?\n\s*\r?\n/);
  const content = [];

  for (const paragraph of paragraphs) {
    const lines = paragraph.split(/\r?\n/);
    const inlineNodes = [];

    lines.forEach((line, index) => {
      if (line.length > 0) {
        inlineNodes.push({ type: 'text', text: line });
      }
      if (index < lines.length - 1) {
        inlineNodes.push({ type: 'hardBreak' });
      }
    });

    if (inlineNodes.length > 0) {
      content.push({
        type: 'paragraph',
        content: inlineNodes,
      });
    }
  }

  if (content.length === 0) {
    return undefined;
  }

  return {
    type: 'doc',
    version: 1,
    content,
  };
};

/**
 * Extract a user-safe error message from a Jira error response payload.
 *
 * @param {number} status
 * @param {unknown} payload
 * @returns {string}
 */
const extractJiraIssueErrorMessage = (status, payload) => {
  if (status === 401) {
    return 'Jira authentication failed. Check the email and API token.';
  }
  if (status === 403) {
    return 'Jira access was denied. The account may lack required permissions.';
  }

  if (payload && typeof payload === 'object') {
    /** @type {string[]} */
    const messages = [];

    if (
      'errorMessages' in payload &&
      Array.isArray(payload.errorMessages)
    ) {
      for (const msg of payload.errorMessages) {
        if (typeof msg === 'string' && msg.trim()) {
          messages.push(msg.trim());
        }
      }
    }

    if (
      'errors' in payload &&
      payload.errors &&
      typeof payload.errors === 'object'
    ) {
      for (const [field, detail] of Object.entries(payload.errors)) {
        if (typeof detail === 'string' && detail.trim()) {
          messages.push(`${field}: ${detail.trim()}`);
        }
      }
    }

    if (messages.length > 0) {
      return messages.join(' ');
    }
  }

  return 'Jira returned an unexpected response while creating the issue.';
};

/**
 * Check whether a value is a valid Jira Atlassian Document Format (ADF) document.
 *
 * @param {unknown} value
 * @returns {value is { type: 'doc', version: 1, content: unknown[] }}
 */
export const isAdfDocument = (value) =>
  Boolean(
    value &&
      typeof value === 'object' &&
      'type' in value &&
      value.type === 'doc' &&
      'version' in value &&
      value.version === 1 &&
      'content' in value &&
      Array.isArray(value.content),
  );

/**
 * @param {unknown} item
 * @returns {{ accountId: string, displayName: string } | null}
 */
const toJiraUser = (item) => {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const accountId =
    typeof item.accountId === 'string' ? item.accountId.trim() : '';
  const displayName =
    typeof item.displayName === 'string' ? item.displayName.trim() : '';
  if (!accountId || !displayName) {
    return null;
  }
  return { accountId, displayName };
};

/**
 * Page through a Jira endpoint that returns a bare array of users.
 *
 * @param {(startAt: number) => string} buildPath
 * @param {(item: any) => boolean} isIncluded
 * @param {object} options
 * @returns {Promise<Array<{ accountId: string, displayName: string }>>}
 */
const fetchJiraUserPages = async (buildPath, isIncluded, options) => {
  /** @type {Array<{ accountId: string, displayName: string }>} */
  const users = [];
  const seen = new Set();
  let startAt = 0;

  for (let page = 0; page < JIRA_MAX_PAGES; page += 1) {
    const payload = await fetchJiraJson(buildPath(startAt), options);

    if (!Array.isArray(payload)) {
      throw createAppError(ERROR_CODES.JIRA_API_ERROR);
    }

    for (const item of payload) {
      if (!item || typeof item !== 'object' || !isIncluded(item)) {
        continue;
      }
      const user = toJiraUser(item);
      if (user && !seen.has(user.accountId)) {
        seen.add(user.accountId);
        users.push(user);
      }
    }

    startAt += payload.length;
    if (payload.length === 0) {
      break;
    }
  }

  return users;
};

/** Human, active Atlassian accounts only (no apps / customers). */
const isActiveHuman = (item) =>
  item.active !== false &&
  (item.accountType === undefined || item.accountType === 'atlassian');

/**
 * Retrieve all active human Jira users via GET /rest/api/3/users/search.
 *
 * @param {{ config?: { baseUrl?: string, email?: string, apiToken?: string } }} [options]
 * @returns {Promise<{ users: Array<{ accountId: string, displayName: string }> }>}
 */
export const getJiraUsers = async (options = {}) => ({
  users: await fetchJiraUserPages(
    (startAt) =>
      `/rest/api/3/users/search?startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
    (item) => item.active === true && isActiveHuman(item),
    options,
  ),
});

/**
 * Retrieve users who can be assigned issues in a project via
 * GET /rest/api/3/user/assignable/search.
 *
 * @param {string} projectKey
 * @param {{ config?: { baseUrl?: string, email?: string, apiToken?: string } }} [options]
 * @returns {Promise<{ users: Array<{ accountId: string, displayName: string }> }>}
 */
export const getJiraAssignableUsers = async (projectKey, options = {}) => {
  const normalizedKey =
    typeof projectKey === 'string' ? projectKey.trim() : '';

  if (!normalizedKey || !PROJECT_KEY_PATTERN.test(normalizedKey)) {
    throw createAppError(
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid Jira project key.',
    );
  }

  return {
    users: await fetchJiraUserPages(
      (startAt) =>
        `/rest/api/3/user/assignable/search?project=${encodeURIComponent(normalizedKey)}&startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
      isActiveHuman,
      {
        ...options,
        notFoundMessage: `Jira project "${normalizedKey}" was not found.`,
      },
    ),
  };
};

const PRIORITY_FIELD_ID = 'priority';

/**
 * Read the priorities offered by a project's create screen for one issue type via
 * GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes/{issueTypeId}.
 * Returns an empty list when the priority field is not offered or the lookup
 * fails: callers then omit the priority instead of guessing.
 *
 * @param {string} projectKey
 * @param {string} issueTypeId
 * @param {{ config?: { baseUrl?: string, email?: string, apiToken?: string } }} [options]
 * @returns {Promise<Array<{ id: string, name: string }>>}
 */
export const getJiraCreatePriorities = async (
  projectKey,
  issueTypeId,
  options = {},
) => {
  try {
    let startAt = 0;

    for (let page = 0; page < JIRA_MAX_PAGES; page += 1) {
      const payload = await fetchJiraJson(
        `/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes/${encodeURIComponent(issueTypeId)}?startAt=${startAt}&maxResults=${JIRA_PAGE_SIZE}`,
        options,
      );

      if (!payload || typeof payload !== 'object') {
        return [];
      }

      const rawFields =
        'fields' in payload && Array.isArray(payload.fields)
          ? payload.fields
          : 'values' in payload && Array.isArray(payload.values)
            ? payload.values
            : [];

      const priorityField = rawFields.find(
        (field) =>
          field &&
          typeof field === 'object' &&
          (field.fieldId === PRIORITY_FIELD_ID ||
            field.key === PRIORITY_FIELD_ID),
      );

      if (priorityField) {
        const allowedValues = Array.isArray(priorityField.allowedValues)
          ? priorityField.allowedValues
          : [];

        return allowedValues
          .filter(
            (value) =>
              value &&
              typeof value === 'object' &&
              (typeof value.id === 'string' || typeof value.id === 'number') &&
              typeof value.name === 'string',
          )
          .map((value) => ({
            id: String(value.id).trim(),
            name: value.name.trim(),
          }))
          .filter((value) => value.id && value.name);
      }

      startAt += rawFields.length;
      const total =
        'total' in payload && typeof payload.total === 'number'
          ? payload.total
          : null;

      if (rawFields.length === 0 || total === null || startAt >= total) {
        break;
      }
    }
  } catch {
    // Metadata is best-effort: without it the priority is omitted.
  }

  return [];
};

/**
 * Create a batch of Jira issues via POST /rest/api/3/issue.
 * Handles partial failures without aborting the entire batch.
 *
 * @param {{
 *   projectKey?: string,
 *   issueTypeId?: string,
 *   issues?: Array<{
 *     clientId?: string,
 *     projectKey?: string,
 *     issueTypeId?: string,
 *     summary?: string,
 *     description?: string | { type: 'doc', version: 1, content: unknown[] },
 *     priority?: string,
 *     assigneeAccountId?: string,
 *     dueDate?: string,
 *   }>,
 * }} input
 * @param {{
 *   config?: {
 *     baseUrl?: string,
 *     email?: string,
 *     apiToken?: string,
 *   },
 * }} [options]
 * @returns {Promise<{
 *   summary: { total: number, created: number, failed: number },
 *   results: Array<{
 *     index: number,
 *     clientId?: string,
 *     summary: string,
 *     status: 'created' | 'failed',
 *     id?: string,
 *     key?: string,
 *     url?: string,
 *     error?: string,
 *     warning?: string,
 *   }>,
 * }>}
 */
export const createJiraIssues = async (input, options = {}) => {
  const resolved = resolveJiraConfig(options.config);
  if (!resolved) {
    throw createAppError(ERROR_CODES.JIRA_NOT_CONFIGURED);
  }

  if (
    !input ||
    typeof input !== 'object' ||
    !Array.isArray(input.issues) ||
    input.issues.length === 0
  ) {
    throw createAppError(
      ERROR_CODES.VALIDATION_ERROR,
      'At least one issue is required.',
    );
  }

  const defaultProjectKey =
    typeof input.projectKey === 'string' ? input.projectKey.trim() : '';
  const defaultIssueTypeId =
    typeof input.issueTypeId === 'string' ? input.issueTypeId.trim() : '';

  if (defaultProjectKey && !PROJECT_KEY_PATTERN.test(defaultProjectKey)) {
    throw createAppError(
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid Jira project key.',
    );
  }

  const baseUrl = normalizeJiraBaseUrl(resolved.baseUrl);
  const endpoint = `${baseUrl}/rest/api/3/issue`;
  const authorization = `Basic ${Buffer.from(
    `${resolved.email}:${resolved.apiToken}`,
    'utf8',
  ).toString('base64')}`;

  /**
   * @type {Array<{
   *   index: number,
   *   clientId?: string,
   *   summary: string,
   *   status: 'created' | 'failed',
   *   id?: string,
   *   key?: string,
   *   url?: string,
   *   error?: string,
   * }>}
   */
  const results = [];
  let createdCount = 0;
  let failedCount = 0;

  /** Create-screen priorities per project + issue type, fetched at most once. */
  const priorityCache = new Map();
  const resolvePriorityId = async (projectKey, issueTypeId, priorityName) => {
    const cacheKey = `${projectKey}|${issueTypeId}`;
    if (!priorityCache.has(cacheKey)) {
      priorityCache.set(
        cacheKey,
        getJiraCreatePriorities(projectKey, issueTypeId, options),
      );
    }
    const available = await priorityCache.get(cacheKey);
    const wanted = priorityName.trim().toLowerCase();
    return (
      available.find((item) => item.name.toLowerCase() === wanted)?.id ?? null
    );
  };

  /** Assignable accountIds per project, fetched at most once. */
  const assignableCache = new Map();
  const isAssignableInProject = async (projectKey, accountId) => {
    if (!assignableCache.has(projectKey)) {
      assignableCache.set(
        projectKey,
        getJiraAssignableUsers(projectKey, options).then(
          (result) => new Set(result.users.map((user) => user.accountId)),
          () => null,
        ),
      );
    }
    const assignable = await assignableCache.get(projectKey);
    // null = lookup failed: report it instead of creating an unassigned issue.
    return assignable === null ? null : assignable.has(accountId);
  };

  const readIssueAssigneeAccountId = async (issueKey) => {
    try {
      const payload = await fetchJiraJson(
        `/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=assignee`,
        options,
      );
      const assignee =
        payload && typeof payload === 'object' && 'fields' in payload
          ? payload.fields?.assignee
          : null;
      return assignee && typeof assignee.accountId === 'string'
        ? assignee.accountId
        : null;
    } catch {
      return undefined;
    }
  };

  const forceIssueAssignee = async (issueKey, accountId) => {
    try {
      const assignResponse = await jiraFetch(
        `${baseUrl}/rest/api/3/issue/${encodeURIComponent(issueKey)}/assignee`,
        {
          method: 'PUT',
          headers: {
            Authorization: authorization,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ accountId }),
        },
      );
      return assignResponse.ok;
    } catch {
      return false;
    }
  };

  for (let index = 0; index < input.issues.length; index += 1) {
    const rawItem = input.issues[index];
    const item = rawItem && typeof rawItem === 'object' ? rawItem : {};
    const clientId =
      typeof item.clientId === 'string' && item.clientId.trim()
        ? item.clientId.trim()
        : undefined;
    const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
    const rawDescription = item.description;
    const projectKey =
      typeof item.projectKey === 'string' && item.projectKey.trim()
        ? item.projectKey.trim()
        : defaultProjectKey;
    const issueTypeId =
      typeof item.issueTypeId === 'string' && item.issueTypeId.trim()
        ? item.issueTypeId.trim()
        : defaultIssueTypeId;

    if (!projectKey || !PROJECT_KEY_PATTERN.test(projectKey)) {
      failedCount += 1;
      results.push({
        index,
        ...(clientId ? { clientId } : {}),
        summary,
        status: 'failed',
        error: 'A valid Jira project key is required.',
      });
      continue;
    }

    if (!issueTypeId) {
      failedCount += 1;
      results.push({
        index,
        ...(clientId ? { clientId } : {}),
        summary,
        status: 'failed',
        error: 'A Jira issue type is required.',
      });
      continue;
    }

    if (!summary) {
      failedCount += 1;
      results.push({
        index,
        ...(clientId ? { clientId } : {}),
        summary,
        status: 'failed',
        error: 'Issue summary is required.',
      });
      continue;
    }

    /** @type {Record<string, unknown>} */
    const fields = {
      project: { key: projectKey },
      issuetype: { id: issueTypeId },
      summary: summary.slice(0, 255),
    };

    // Native Priority: resolve the id from the project's Jira metadata by name.
    // Omitted when no priority was given or the project does not offer it.
    const priorityName =
      typeof item.priority === 'string' ? item.priority.trim() : '';
    if (priorityName) {
      const priorityId = await resolvePriorityId(
        projectKey,
        issueTypeId,
        priorityName,
      );
      if (priorityId) {
        fields.priority = { id: priorityId };
      }
    }

    // Native Due Date: `YYYY-MM-DD` only; omitted when empty.
    const dueDate =
      typeof item.dueDate === 'string' ? item.dueDate.trim() : '';
    if (dueDate) {
      const parsedDueDate = new Date(`${dueDate}T00:00:00Z`);
      const isValidDueDate =
        /^\d{4}-\d{2}-\d{2}$/.test(dueDate) &&
        !Number.isNaN(parsedDueDate.getTime()) &&
        parsedDueDate.toISOString().slice(0, 10) === dueDate;
      if (!isValidDueDate) {
        failedCount += 1;
        results.push({
          index,
          ...(clientId ? { clientId } : {}),
          summary,
          status: 'failed',
          error: 'The due date must be a valid date (YYYY-MM-DD).',
        });
        continue;
      }
      fields.duedate = dueDate;
    }

    // Native Assignee: validate against the destination project first.
    // Unassigned (no accountId) omits the field entirely.
    const assigneeAccountId =
      typeof item.assigneeAccountId === 'string'
        ? item.assigneeAccountId.trim()
        : '';
    if (assigneeAccountId) {
      const assignable = await isAssignableInProject(
        projectKey,
        assigneeAccountId,
      );
      if (assignable !== true) {
        failedCount += 1;
        results.push({
          index,
          ...(clientId ? { clientId } : {}),
          summary,
          status: 'failed',
          error:
            assignable === false
              ? `The selected assignee cannot be assigned issues in Jira project ${projectKey}. Choose another user or Unassigned.`
              : `Unable to verify that the selected assignee can be assigned issues in Jira project ${projectKey}.`,
        });
        continue;
      }
      fields.assignee = { accountId: assigneeAccountId };
    }

    const adfDescription = isAdfDocument(rawDescription)
      ? rawDescription.content.length > 0
        ? rawDescription
        : undefined
      : textToAdf(typeof rawDescription === 'string' ? rawDescription : '');
    if (adfDescription) {
      fields.description = adfDescription;
    }

    /** @type {Response} */
    let response;
    try {
      response = await jiraFetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: authorization,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields }),
      });
    } catch {
      failedCount += 1;
      results.push({
        index,
        ...(clientId ? { clientId } : {}),
        summary,
        status: 'failed',
        error:
          'Unable to reach Jira. Check the base URL and network connection.',
      });
      continue;
    }

    /** @type {unknown} */
    let payload;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      failedCount += 1;
      results.push({
        index,
        ...(clientId ? { clientId } : {}),
        summary,
        status: 'failed',
        error: extractJiraIssueErrorMessage(response.status, payload),
      });
      continue;
    }

    const id =
      payload &&
      typeof payload === 'object' &&
      'id' in payload &&
      (typeof payload.id === 'string' || typeof payload.id === 'number')
        ? String(payload.id).trim()
        : '';
    const key =
      payload &&
      typeof payload === 'object' &&
      'key' in payload &&
      typeof payload.key === 'string'
        ? payload.key.trim()
        : '';

    if (!id || !key) {
      failedCount += 1;
      results.push({
        index,
        ...(clientId ? { clientId } : {}),
        summary,
        status: 'failed',
        error: 'Jira returned an unexpected response while creating the issue.',
      });
      continue;
    }

    // Ensure the created issue is really assigned to the selected user.
    let warning;
    if (assigneeAccountId) {
      let actual = await readIssueAssigneeAccountId(key);
      if (actual !== assigneeAccountId) {
        await forceIssueAssignee(key, assigneeAccountId);
        actual = await readIssueAssigneeAccountId(key);
      }
      if (actual !== assigneeAccountId) {
        warning =
          'The issue was created, but Jira did not confirm the selected assignee. Check the assignee in Jira.';
      }
    }

    createdCount += 1;
    results.push({
      index,
      ...(clientId ? { clientId } : {}),
      summary,
      status: 'created',
      id,
      key,
      url: `${baseUrl}/browse/${encodeURIComponent(key)}`,
      ...(warning ? { warning } : {}),
    });
  }

  return {
    summary: {
      total: input.issues.length,
      created: createdCount,
      failed: failedCount,
    },
    results,
  };
};
