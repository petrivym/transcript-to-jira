import { Router } from 'express';

import {
  createJiraIssuesHandler,
  listJiraBoardProjectsHandler,
  listJiraBoardsHandler,
  listJiraProjectIssueTypesHandler,
  listJiraProjectsHandler,
  testJiraConnectionHandler,
} from '../controllers/jira.controller.js';

export const jiraRouter = Router();

jiraRouter.get('/test-connection', testJiraConnectionHandler);
jiraRouter.get('/projects', listJiraProjectsHandler);
jiraRouter.get('/boards', listJiraBoardsHandler);
jiraRouter.get('/boards/:boardId/projects', listJiraBoardProjectsHandler);
jiraRouter.get(
  '/projects/:projectKey/issue-types',
  listJiraProjectIssueTypesHandler,
);
jiraRouter.post('/issues', createJiraIssuesHandler);
