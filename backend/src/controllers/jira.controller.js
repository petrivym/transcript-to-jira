import {
  createJiraIssues,
  getJiraAssignableUsers,
  getJiraBoardProjects,
  getJiraBoards,
  getJiraProjectIssueTypes,
  getJiraProjects,
  getJiraUsers,
  testJiraConnection,
} from '../services/jira.service.js';

/**
 * GET /api/integrations/jira/test-connection
 *
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 */
export const testJiraConnectionHandler = async (_req, res) => {
  const result = await testJiraConnection();
  res.status(200).json(result);
};

/**
 * GET /api/integrations/jira/projects
 *
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 */
export const listJiraProjectsHandler = async (_req, res) => {
  const result = await getJiraProjects();
  res.status(200).json(result);
};

/**
 * GET /api/integrations/jira/boards
 *
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 */
export const listJiraBoardsHandler = async (_req, res) => {
  const result = await getJiraBoards();
  res.status(200).json(result);
};

/**
 * GET /api/integrations/jira/boards/:boardId/projects
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const listJiraBoardProjectsHandler = async (req, res) => {
  const result = await getJiraBoardProjects(req.params.boardId);
  res.status(200).json(result);
};

/**
 * GET /api/integrations/jira/projects/:projectKey/issue-types
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const listJiraProjectIssueTypesHandler = async (req, res) => {
  const result = await getJiraProjectIssueTypes(req.params.projectKey);
  res.status(200).json(result);
};

/**
 * GET /api/integrations/jira/users
 *
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 */
export const listJiraUsersHandler = async (_req, res) => {
  const result = await getJiraUsers();
  res.status(200).json(result);
};

/**
 * GET /api/integrations/jira/projects/:projectKey/assignable-users
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const listJiraAssignableUsersHandler = async (req, res) => {
  const result = await getJiraAssignableUsers(req.params.projectKey);
  res.status(200).json(result);
};

/**
 * POST /api/integrations/jira/issues
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const createJiraIssuesHandler = async (req, res) => {
  const result = await createJiraIssues(req.body);
  res.status(200).json(result);
};
