import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../shared/api';
import {
  fetchJiraProjectIssueTypes,
  fetchJiraProjects,
  testJiraConnection,
  type JiraConnectionStatus,
  type JiraIssueType,
  type JiraProject,
} from '../../../shared/services';

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};

interface UseJiraConfigurationDataOptions {
  selectedProjectKey: string | null;
  initialConnection?: JiraConnectionStatus;
}

export interface UseJiraConfigurationDataResult {
  connection: JiraConnectionStatus | null;
  isCheckingConnection: boolean;
  projects: JiraProject[];
  isLoadingProjects: boolean;
  projectsLoaded: boolean;
  projectsError: string | null;
  retryProjects: () => void;
  issueTypes: JiraIssueType[];
  isLoadingIssueTypes: boolean;
  issueTypesLoaded: boolean;
  issueTypesError: string | null;
  retryIssueTypes: () => void;
}

interface ProjectsFetchState {
  version: number;
  items: JiraProject[];
  loaded: boolean;
  error: string | null;
}

interface IssueTypesFetchState {
  projectKey: string;
  version: number;
  items: JiraIssueType[];
  loaded: boolean;
  error: string | null;
}

export const useJiraConfigurationData = ({
  selectedProjectKey,
  initialConnection,
}: UseJiraConfigurationDataOptions): UseJiraConfigurationDataResult => {
  const [fetchedConnection, setFetchedConnection] =
    useState<JiraConnectionStatus | null>(null);
  const [connectionSettled, setConnectionSettled] = useState(false);

  const [projectsRequestVersion, setProjectsRequestVersion] = useState(0);
  const [projectsState, setProjectsState] =
    useState<ProjectsFetchState | null>(null);

  const [issueTypesRequestVersion, setIssueTypesRequestVersion] = useState(0);
  const [issueTypesState, setIssueTypesState] =
    useState<IssueTypesFetchState | null>(null);

  useEffect(() => {
    if (initialConnection) {
      return;
    }

    const controller = new AbortController();

    testJiraConnection(controller.signal)
      .then((status) => {
        if (!controller.signal.aborted) {
          setFetchedConnection(status);
          setConnectionSettled(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFetchedConnection({ connected: false });
          setConnectionSettled(true);
        }
      });

    return () => {
      controller.abort();
    };
  }, [initialConnection]);

  useEffect(() => {
    const controller = new AbortController();

    fetchJiraProjects(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setProjectsState({
            version: projectsRequestVersion,
            items,
            loaded: true,
            error: null,
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setProjectsState({
            version: projectsRequestVersion,
            items: [],
            loaded: false,
            error: getErrorMessage(error, 'Failed to load Jira projects.'),
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [projectsRequestVersion]);

  const isProjectsCurrent =
    projectsState !== null && projectsState.version === projectsRequestVersion;
  const projects = isProjectsCurrent ? projectsState.items : [];
  const isLoadingProjects = !isProjectsCurrent;
  const projectsLoaded = isProjectsCurrent ? projectsState.loaded : false;
  const projectsError = isProjectsCurrent ? projectsState.error : null;

  const effectiveProjectKey = selectedProjectKey ?? projects[0]?.key ?? null;

  useEffect(() => {
    if (!effectiveProjectKey) {
      return;
    }

    const controller = new AbortController();

    fetchJiraProjectIssueTypes(effectiveProjectKey, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setIssueTypesState({
            projectKey: effectiveProjectKey,
            version: issueTypesRequestVersion,
            items,
            loaded: true,
            error: null,
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setIssueTypesState({
            projectKey: effectiveProjectKey,
            version: issueTypesRequestVersion,
            items: [],
            loaded: false,
            error: getErrorMessage(error, 'Failed to load Jira issue types.'),
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [effectiveProjectKey, issueTypesRequestVersion]);

  const retryProjects = useCallback(() => {
    setProjectsRequestVersion((version) => version + 1);
  }, []);

  const retryIssueTypes = useCallback(() => {
    setIssueTypesRequestVersion((version) => version + 1);
  }, []);

  const connection = initialConnection ?? fetchedConnection;
  const isCheckingConnection = initialConnection ? false : !connectionSettled;

  const isIssueTypesCurrent =
    Boolean(effectiveProjectKey) &&
    issueTypesState !== null &&
    issueTypesState.projectKey === effectiveProjectKey &&
    issueTypesState.version === issueTypesRequestVersion;
  const issueTypes = isIssueTypesCurrent ? issueTypesState.items : [];
  const isLoadingIssueTypes =
    Boolean(effectiveProjectKey) && !isIssueTypesCurrent;
  const issueTypesLoaded = isIssueTypesCurrent ? issueTypesState.loaded : false;
  const issueTypesError = isIssueTypesCurrent ? issueTypesState.error : null;

  return {
    connection,
    isCheckingConnection,
    projects,
    isLoadingProjects,
    projectsLoaded,
    projectsError,
    retryProjects,
    issueTypes,
    isLoadingIssueTypes,
    issueTypesLoaded,
    issueTypesError,
    retryIssueTypes,
  };
};
