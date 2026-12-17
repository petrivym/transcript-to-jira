export const DEFAULT_API_BASE_URL = 'http://localhost:3000';

export const API_PATHS = {
  MEETINGS_ANALYZE: '/api/meetings/analyze',
  JIRA_TEST_CONNECTION: '/api/integrations/jira/test-connection',
  JIRA_PROJECTS: '/api/integrations/jira/projects',
  JIRA_BOARDS: '/api/integrations/jira/boards',
  JIRA_ISSUES: '/api/integrations/jira/issues',
  JIRA_USERS: '/api/integrations/jira/users',
  jiraProjectAssignableUsers: (projectKey: string): string =>
    `/api/integrations/jira/projects/${encodeURIComponent(projectKey)}/assignable-users`,
  jiraBoardProjects: (boardId: string): string =>
    `/api/integrations/jira/boards/${encodeURIComponent(boardId)}/projects`,
  jiraProjectIssueTypes: (projectKey: string): string =>
    `/api/integrations/jira/projects/${encodeURIComponent(projectKey)}/issue-types`,
} as const;

export const API_ERROR_CODES = {
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export const API_ERROR_MESSAGES = {
  REQUEST_FAILED: 'Request failed.',
  UNEXPECTED_RESPONSE: 'Unexpected response from the server.',
} as const;
