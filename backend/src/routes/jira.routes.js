import { Router } from 'express';

import {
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
