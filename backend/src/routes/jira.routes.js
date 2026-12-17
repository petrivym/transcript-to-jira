import { Router } from "express";

import {
  createJiraIssuesHandler,
  listJiraAssignableUsersHandler,
  listJiraBoardProjectsHandler,
  listJiraBoardsHandler,
  listJiraProjectIssueTypesHandler,
  listJiraProjectsHandler,
  listJiraUsersHandler,
  testJiraConnectionHandler,
} from "../controllers/jira.controller.js";

export const jiraRouter = Router();

jiraRouter.get("/test-connection", testJiraConnectionHandler);
jiraRouter.get("/projects", listJiraProjectsHandler);
jiraRouter.get("/boards", listJiraBoardsHandler);
jiraRouter.get("/boards/:boardId/projects", listJiraBoardProjectsHandler);
jiraRouter.get(
  "/projects/:projectKey/issue-types",
  listJiraProjectIssueTypesHandler,
);
jiraRouter.get("/users", listJiraUsersHandler);
jiraRouter.get(
  "/projects/:projectKey/assignable-users",
  listJiraAssignableUsersHandler,
);
jiraRouter.post("/issues", createJiraIssuesHandler);
