import { getJiraUsers } from './jira.service.js';

/**
 * Active Jira users, or [] when Jira is not configured / unreachable
 * (the analysis itself must never fail because of Jira).
 *
 * @returns {Promise<Array<{ accountId: string, displayName: string }>>}
 */
export const loadJiraUsersSafely = async () => {
  try {
    return (await getJiraUsers()).users;
  } catch {
    return [];
  }
};

/**
 * Turn the refs the model returned ("U3") into real Jira users. The model
 * only ever sees display names and refs; accounts are looked up in the real
 * roster here, so an unknown or invented ref is simply ignored.
 *
 * One user → matched; several → ambiguous (the human confirms); none → none.
 *
 * @param {string | null | undefined} ownerName
 * @param {string[] | undefined} ownerJiraRefs
 * @param {Array<{ ref: string, accountId: string, displayName: string }>} roster
 */
export const resolveAssigneeMatch = (ownerName, ownerJiraRefs, roster) => {
  const owner =
    typeof ownerName === 'string' && ownerName.trim() ? ownerName.trim() : null;
  const byRef = new Map(roster.map((entry) => [entry.ref, entry]));

  const candidates = [];
  const seen = new Set();
  for (const ref of Array.isArray(ownerJiraRefs) ? ownerJiraRefs : []) {
    const entry = typeof ref === 'string' ? byRef.get(ref.trim()) : undefined;
    if (entry && !seen.has(entry.accountId)) {
      seen.add(entry.accountId);
      candidates.push({
        accountId: entry.accountId,
        displayName: entry.displayName,
      });
    }
  }

  // Without an owner supported by the transcript there is nobody to assign.
  if (!owner || candidates.length === 0) {
    return {
      status: 'none',
      accountId: null,
      candidates: [],
      ownerName: owner,
      source: 'ai',
    };
  }

  if (candidates.length === 1) {
    return {
      status: 'matched',
      accountId: candidates[0].accountId,
      candidates,
      ownerName: owner,
      source: 'ai',
    };
  }

  return {
    status: 'ambiguous',
    accountId: null,
    candidates,
    ownerName: owner,
    source: 'ai',
  };
};

/**
 * Attach `assigneeMatch` to every Action (and drop the internal `ownerJiraRefs`).
 *
 * @template {{ ownerName?: string | null, ownerJiraRefs?: string[] }} T
 * @param {T[]} actions
 * @param {Array<{ ref: string, accountId: string, displayName: string }>} roster
 */
export const attachAssigneeMatches = (actions, roster) => {
  if (!Array.isArray(actions)) {
    return actions;
  }

  return actions.map((action) => {
    const { ownerJiraRefs, ...rest } = action;
    return {
      ...rest,
      assigneeMatch: resolveAssigneeMatch(action.ownerName, ownerJiraRefs, roster),
    };
  });
};
