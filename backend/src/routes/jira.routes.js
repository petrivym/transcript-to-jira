import { Router } from 'express';

import {
  createJiraIssuesHandler,
  listJiraProjectIssueTypesHandler,
  listJiraProjectsHandler,
  testJiraConnectionHandler,
} from '../controllers/jira.controller.js';

export const jiraRouter = Router();

jiraRouter.get('/test-connection', testJiraConnectionHandler);
jiraRouter.get('/projects', listJiraProjectsHandler);
jiraRouter.get(
  '/projects/:projectKey/issue-types',
  listJiraProjectIssueTypesHandler,
);
jiraRouter.post('/issues', createJiraIssuesHandler);
