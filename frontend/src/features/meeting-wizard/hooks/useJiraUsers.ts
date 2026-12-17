import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../shared/api';
import {
  fetchJiraAssignableUsers,
  fetchJiraUsers,
  type JiraUser,
} from '../../../shared/services';

interface UsersState {
  key: string;
  version: number;
  users: JiraUser[];
  loaded: boolean;
  error: string | null;
}

export interface UseJiraUsersResult {
  users: JiraUser[];
  isLoading: boolean;
  loaded: boolean;
  error: string | null;
  retry: () => void;
}

const ALL_USERS_KEY = '__all__';

const getErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Failed to load Jira users.';
};

/** `scopeKey` null = do not load. Results are keyed so stale responses are ignored. */
const useJiraUserList = (
  scopeKey: string | null,
  load: (signal: AbortSignal) => Promise<JiraUser[]>,
): UseJiraUsersResult => {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<UsersState | null>(null);

  useEffect(() => {
    if (!scopeKey) {
      return;
    }

    const controller = new AbortController();

    load(controller.signal)
      .then((users) => {
        if (!controller.signal.aborted) {
          setState({ key: scopeKey, version, users, loaded: true, error: null });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key: scopeKey,
            version,
            users: [],
            loaded: false,
            error: getErrorMessage(error),
          });
        }
      });

    return () => {
      controller.abort();
    };
    // `load` is derived from scopeKey by the callers below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, version]);

  const retry = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);

  const isCurrent =
    Boolean(scopeKey) &&
    state !== null &&
    state.key === scopeKey &&
    state.version === version;

  return {
    users: isCurrent ? state.users : [],
    isLoading: Boolean(scopeKey) && !isCurrent,
    loaded: isCurrent ? state.loaded : false,
    error: isCurrent ? state.error : null,
    retry,
  };
};

/** All active Jira users available to the connected account (Step 2). */
export const useJiraUsers = (): UseJiraUsersResult =>
  useJiraUserList(ALL_USERS_KEY, (signal) => fetchJiraUsers(signal));

/** Users assignable in one project (Step 3). */
export const useJiraAssignableUsers = (
  projectKey: string | null,
): UseJiraUsersResult =>
  useJiraUserList(projectKey, (signal) =>
    fetchJiraAssignableUsers(projectKey ?? '', signal),
  );
