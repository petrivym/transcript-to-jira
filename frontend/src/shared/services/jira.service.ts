import { getApiBaseUrl } from '../api/config';
import { parseApiError } from '../api/http';
import { API_PATHS } from '../constants/api';

export interface JiraConnectionStatus {
  connected: boolean;
  user?: {
    displayName: string;
  };
  instanceName?: string;
}

export interface JiraProject {
  id: string;
  key: string;
  name: string;
}

export interface JiraBoard {
  id: string;
  name: string;
  type?: string;
  project?: JiraProject | null;
}

export interface JiraIssueType {
  id: string;
  name: string;
  description?: string;
  subtask?: boolean;
}

export interface JiraConfiguration {
  board?: JiraBoard | null;
  project: JiraProject | null;
  issueType: JiraIssueType | null;
}

export interface ExportIssueConfig {
  actionId: string;
  issueTypeId: string | null;
}

export interface JiraAdfDocument {
  type: 'doc';
  version: 1;
  content: unknown[];
}

export interface CreateJiraIssueItemInput {
  clientId: string;
  issueTypeId: string;
  summary: string;
  description: string | JiraAdfDocument;
  /** Priority name; the backend resolves the Jira priority id from project metadata. */
  priority?: string;
  /** Jira accountId of the assignee; omitted for Unassigned. */
  assigneeAccountId?: string;
  /** Due date as `YYYY-MM-DD` (native Jira field); omitted when empty. */
  dueDate?: string;
}

export interface JiraUser {
  accountId: string;
  displayName: string;
}

export interface CreateJiraIssuesRequest {
  projectKey: string;
  issueTypeId?: string;
  issues: CreateJiraIssueItemInput[];
}

export interface JiraIssueCreationItemResult {
  index: number;
  clientId?: string;
  summary: string;
  status: 'created' | 'failed';
  id?: string;
  key?: string;
  url?: string;
  error?: string;
  warning?: string;
}

export interface CreateJiraIssuesResponse {
  summary: {
    total: number;
    created: number;
    failed: number;
  };
  results: JiraIssueCreationItemResult[];
}

export const testJiraConnection = async (
  signal?: AbortSignal,
): Promise<JiraConnectionStatus> => {
  const response = await fetch(
    `${getApiBaseUrl()}${API_PATHS.JIRA_TEST_CONNECTION}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    },
  );

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as Partial<JiraConnectionStatus>;

  return {
    connected: Boolean(payload.connected),
    user: payload.user,
    instanceName: payload.instanceName,
  };
};

export const fetchJiraProjects = async (
  signal?: AbortSignal,
): Promise<JiraProject[]> => {
  const response = await fetch(`${getApiBaseUrl()}${API_PATHS.JIRA_PROJECTS}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as { projects?: unknown };

  if (!payload || !Array.isArray(payload.projects)) {
    throw new Error('Unexpected Jira projects response.');
  }

  return payload.projects.filter(
    (item): item is JiraProject =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as JiraProject).id === 'string' &&
      typeof (item as JiraProject).key === 'string' &&
      typeof (item as JiraProject).name === 'string',
  );
};

export const fetchJiraBoards = async (
  signal?: AbortSignal,
): Promise<JiraBoard[]> => {
  const response = await fetch(`${getApiBaseUrl()}${API_PATHS.JIRA_BOARDS}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as { boards?: unknown };

  if (!payload || !Array.isArray(payload.boards)) {
    throw new Error('Unexpected Jira boards response.');
  }

  return payload.boards.filter(
    (item): item is JiraBoard =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as JiraBoard).id === 'string' &&
      typeof (item as JiraBoard).name === 'string',
  );
};

export const fetchJiraBoardProjects = async (
  boardId: string,
  signal?: AbortSignal,
): Promise<JiraProject[]> => {
  const response = await fetch(
    `${getApiBaseUrl()}${API_PATHS.jiraBoardProjects(boardId)}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    },
  );

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as { projects?: unknown };

  if (!payload || !Array.isArray(payload.projects)) {
    throw new Error('Unexpected Jira board projects response.');
  }

  return payload.projects.filter(
    (item): item is JiraProject =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as JiraProject).id === 'string' &&
      typeof (item as JiraProject).key === 'string' &&
      typeof (item as JiraProject).name === 'string',
  );
};

export const fetchJiraProjectIssueTypes = async (
  projectKey: string,
  signal?: AbortSignal,
): Promise<JiraIssueType[]> => {
  const response = await fetch(
    `${getApiBaseUrl()}${API_PATHS.jiraProjectIssueTypes(projectKey)}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    },
  );

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as { issueTypes?: unknown };

  if (!payload || !Array.isArray(payload.issueTypes)) {
    throw new Error('Unexpected Jira issue types response.');
  }

  return payload.issueTypes.filter(
    (item): item is JiraIssueType =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as JiraIssueType).id === 'string' &&
      typeof (item as JiraIssueType).name === 'string',
  );
};

const requestJiraUsers = async (
  path: string,
  signal?: AbortSignal,
): Promise<JiraUser[]> => {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as { users?: unknown };

  if (!payload || !Array.isArray(payload.users)) {
    throw new Error('Unexpected Jira users response.');
  }

  return payload.users.filter(
    (item): item is JiraUser =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as JiraUser).accountId === 'string' &&
      typeof (item as JiraUser).displayName === 'string',
  );
};

export const fetchJiraUsers = (signal?: AbortSignal): Promise<JiraUser[]> =>
  requestJiraUsers(API_PATHS.JIRA_USERS, signal);

export const fetchJiraAssignableUsers = (
  projectKey: string,
  signal?: AbortSignal,
): Promise<JiraUser[]> =>
  requestJiraUsers(API_PATHS.jiraProjectAssignableUsers(projectKey), signal);

export const createJiraIssues = async (
  request: CreateJiraIssuesRequest,
  signal?: AbortSignal,
): Promise<CreateJiraIssuesResponse> => {
  const response = await fetch(`${getApiBaseUrl()}${API_PATHS.JIRA_ISSUES}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const payload = (await response.json()) as Partial<CreateJiraIssuesResponse>;

  if (
    !payload ||
    !payload.summary ||
    !Array.isArray(payload.results)
  ) {
    throw new Error('Unexpected Jira issue creation response.');
  }

  return {
    summary: payload.summary,
    results: payload.results,
  };
};
