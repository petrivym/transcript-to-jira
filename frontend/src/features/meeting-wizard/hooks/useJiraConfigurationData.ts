import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../shared/api';
import {
  fetchJiraBoardProjects,
  fetchJiraBoards,
  fetchJiraProjectIssueTypes,
  testJiraConnection,
  type JiraBoard,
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
  selectedBoard: JiraBoard | null;
  selectedProject: JiraProject | null;
  initialConnection?: JiraConnectionStatus;
}

export interface UseJiraConfigurationDataResult {
  connection: JiraConnectionStatus | null;
  isCheckingConnection: boolean;
  boards: JiraBoard[];
  isLoadingBoards: boolean;
  boardsLoaded: boolean;
  boardsError: string | null;
  retryBoards: () => void;
  associatedProjects: JiraProject[];
  isLoadingBoardProjects: boolean;
  boardProjectsLoaded: boolean;
  boardProjectsError: string | null;
  retryBoardProjects: () => void;
  resolvedProject: JiraProject | null;
  issueTypes: JiraIssueType[];
  isLoadingIssueTypes: boolean;
  issueTypesLoaded: boolean;
  issueTypesError: string | null;
  retryIssueTypes: () => void;
}

interface BoardsFetchState {
  version: number;
  items: JiraBoard[];
  loaded: boolean;
  error: string | null;
}

interface BoardProjectsFetchState {
  boardId: string;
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
  selectedBoard,
  selectedProject,
  initialConnection,
}: UseJiraConfigurationDataOptions): UseJiraConfigurationDataResult => {
  const [fetchedConnection, setFetchedConnection] =
    useState<JiraConnectionStatus | null>(null);
  const [connectionSettled, setConnectionSettled] = useState(false);

  const [boardsRequestVersion, setBoardsRequestVersion] = useState(0);
  const [boardsState, setBoardsState] = useState<BoardsFetchState | null>(null);

  const [boardProjectsRequestVersion, setBoardProjectsRequestVersion] =
    useState(0);
  const [boardProjectsState, setBoardProjectsState] =
    useState<BoardProjectsFetchState | null>(null);

  const [issueTypesRequestVersion, setIssueTypesRequestVersion] = useState(0);
  const [issueTypesState, setIssueTypesState] =
    useState<IssueTypesFetchState | null>(null);

  const selectedBoardId = selectedBoard?.id ?? null;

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

    fetchJiraBoards(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setBoardsState({
            version: boardsRequestVersion,
            items,
            loaded: true,
            error: null,
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBoardsState({
            version: boardsRequestVersion,
            items: [],
            loaded: false,
            error: getErrorMessage(error, 'Failed to load Jira boards.'),
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [boardsRequestVersion]);

  useEffect(() => {
    if (!selectedBoardId) {
      return;
    }

    const controller = new AbortController();

    fetchJiraBoardProjects(selectedBoardId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setBoardProjectsState({
            boardId: selectedBoardId,
            version: boardProjectsRequestVersion,
            items,
            loaded: true,
            error: null,
          });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBoardProjectsState({
            boardId: selectedBoardId,
            version: boardProjectsRequestVersion,
            items: [],
            loaded: false,
            error: getErrorMessage(
              error,
              'Failed to load projects for this board.',
            ),
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedBoardId, boardProjectsRequestVersion]);

  const isBoardsCurrent =
    boardsState !== null && boardsState.version === boardsRequestVersion;
  const boards = isBoardsCurrent ? boardsState.items : [];
  const isLoadingBoards = !isBoardsCurrent;
  const boardsLoaded = isBoardsCurrent ? boardsState.loaded : false;
  const boardsError = isBoardsCurrent ? boardsState.error : null;

  const isBoardProjectsCurrent =
    Boolean(selectedBoardId) &&
    boardProjectsState !== null &&
    boardProjectsState.boardId === selectedBoardId &&
    boardProjectsState.version === boardProjectsRequestVersion;
  const rawBoardProjects = isBoardProjectsCurrent
    ? boardProjectsState.items
    : [];
  const isLoadingBoardProjects =
    Boolean(selectedBoardId) && !isBoardProjectsCurrent;
  const boardProjectsLoaded = isBoardProjectsCurrent
    ? boardProjectsState.loaded
    : false;
  const boardProjectsError = isBoardProjectsCurrent
    ? boardProjectsState.error
    : null;

  // Fall back to board.project location metadata if /board/:id/project returns empty
  const associatedProjects =
    rawBoardProjects.length > 0
      ? rawBoardProjects
      : boardProjectsLoaded && selectedBoard?.project
        ? [selectedBoard.project]
        : [];

  let resolvedProject: JiraProject | null = null;
  if (selectedBoardId) {
    if (associatedProjects.length === 1) {
      resolvedProject = associatedProjects[0];
    } else if (associatedProjects.length > 1 && selectedProject) {
      resolvedProject =
        associatedProjects.find((p) => p.key === selectedProject.key) ?? null;
    }
  } else if (selectedProject) {
    resolvedProject = selectedProject;
  }

  const effectiveProjectKey = resolvedProject?.key ?? null;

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

  const retryBoards = useCallback(() => {
    setBoardsRequestVersion((version) => version + 1);
  }, []);

  const retryBoardProjects = useCallback(() => {
    setBoardProjectsRequestVersion((version) => version + 1);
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
    boards,
    isLoadingBoards,
    boardsLoaded,
    boardsError,
    retryBoards,
    associatedProjects,
    isLoadingBoardProjects,
    boardProjectsLoaded,
    boardProjectsError,
    retryBoardProjects,
    resolvedProject,
    issueTypes,
    isLoadingIssueTypes,
    issueTypesLoaded,
    issueTypesError,
    retryIssueTypes,
  };
};
