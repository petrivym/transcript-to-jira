import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../../shared/api';
import {
  fetchJiraProjectIssueTypes,
  fetchJiraProjects,
  testJiraConnection,
  type JiraConnectionStatus,
  type JiraIssueType,
  type JiraProject,
} from '../../../../shared/services';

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

export const useJiraConfigurationData = ({
  selectedProjectKey,
  initialConnection,
}: UseJiraConfigurationDataOptions): UseJiraConfigurationDataResult => {
  const [connection, setConnection] = useState<JiraConnectionStatus | null>(
    initialConnection ?? null,
  );
  const [isCheckingConnection, setIsCheckingConnection] = useState(
    !initialConnection,
  );

  const [projects, setProjects] = useState<JiraProject[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [projectsRequestVersion, setProjectsRequestVersion] = useState(0);

  const [issueTypes, setIssueTypes] = useState<JiraIssueType[]>([]);
  const [isLoadingIssueTypes, setIsLoadingIssueTypes] = useState(false);
  const [issueTypesLoaded, setIssueTypesLoaded] = useState(false);
  const [issueTypesError, setIssueTypesError] = useState<string | null>(null);
  const [issueTypesRequestVersion, setIssueTypesRequestVersion] = useState(0);

  useEffect(() => {
    if (initialConnection) {
      setConnection(initialConnection);
      setIsCheckingConnection(false);
      return;
    }

    const controller = new AbortController();
    setIsCheckingConnection(true);

    testJiraConnection(controller.signal)
      .then((status) => {
        if (!controller.signal.aborted) {
          setConnection(status);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnection({ connected: false });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsCheckingConnection(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [initialConnection]);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingProjects(true);
    setProjectsError(null);

    fetchJiraProjects(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setProjects(result);
          setProjectsLoaded(true);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setProjects([]);
          setProjectsLoaded(false);
          setProjectsError(
            getErrorMessage(error, 'Failed to load Jira projects.'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingProjects(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [projectsRequestVersion]);

  useEffect(() => {
    if (!selectedProjectKey) {
      setIssueTypes([]);
      setIsLoadingIssueTypes(false);
      setIssueTypesLoaded(false);
      setIssueTypesError(null);
      return;
    }

    const controller = new AbortController();
    setIssueTypes([]);
    setIsLoadingIssueTypes(true);
    setIssueTypesLoaded(false);
    setIssueTypesError(null);

    fetchJiraProjectIssueTypes(selectedProjectKey, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setIssueTypes(result);
          setIssueTypesLoaded(true);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setIssueTypes([]);
          setIssueTypesLoaded(false);
          setIssueTypesError(
            getErrorMessage(error, 'Failed to load Jira issue types.'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingIssueTypes(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedProjectKey, issueTypesRequestVersion]);

  const retryProjects = useCallback(() => {
    setProjectsRequestVersion((version) => version + 1);
  }, []);

  const retryIssueTypes = useCallback(() => {
    setIssueTypesRequestVersion((version) => version + 1);
  }, []);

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
