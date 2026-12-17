import { getJiraUsers } from './jira.service.js';

/**
 * @param {string} value
 * @returns {string[]}
 */
export const tokenizeName = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

/**
 * Deterministic owner → Jira user matching (no LLM).
 * Tier 1: identical normalized token sets (order-insensitive).
 * Tier 2: every owner token appears in the user's name tokens.
 * Exactly one match → matched; several → ambiguous; none → none.
 *
 * @param {string | null | undefined} ownerName
 * @param {Array<{ accountId: string, displayName: string }>} users
 * @returns {{
 *   status: 'matched' | 'ambiguous' | 'none',
 *   accountId: string | null,
 *   candidates: Array<{ accountId: string, displayName: string }>,
 *   ownerName: string | null,
 * }}
 */
export const matchOwnerToJiraUsers = (ownerName, users) => {
  const owner = typeof ownerName === 'string' ? ownerName.trim() : '';
  const ownerTokens = tokenizeName(owner);

  if (ownerTokens.length === 0) {
    return { status: 'none', accountId: null, candidates: [], ownerName: null };
  }

  const ownerKey = [...ownerTokens].sort().join(' ');
  const withTokens = users.map((user) => ({
    user,
    tokens: tokenizeName(user.displayName),
  }));

  let matches = withTokens
    .filter(({ tokens }) => [...tokens].sort().join(' ') === ownerKey)
    .map(({ user }) => user);

  if (matches.length === 0) {
    matches = withTokens
      .filter(({ tokens }) =>
        ownerTokens.every((token) => tokens.includes(token)),
      )
      .map(({ user }) => user);
  }

  if (matches.length === 1) {
    return {
      status: 'matched',
      accountId: matches[0].accountId,
      candidates: [matches[0]],
      ownerName: owner,
    };
  }

  if (matches.length > 1) {
    return {
      status: 'ambiguous',
      accountId: null,
      candidates: matches,
      ownerName: owner,
    };
  }

  return { status: 'none', accountId: null, candidates: [], ownerName: owner };
};

/**
 * Attach `assigneeMatch` to every Action. When Jira is unavailable every
 * match is `none` (the analysis itself must never fail because of Jira).
 *
 * @template {{ ownerName?: string | null }} T
 * @param {T[]} actions
 * @returns {Promise<Array<T & { assigneeMatch: ReturnType<typeof matchOwnerToJiraUsers> }>>}
 */
export const attachAssigneeMatches = async (actions) => {
  if (!Array.isArray(actions)) {
    return actions;
  }

  const hasOwner = actions.some(
    (action) => typeof action?.ownerName === 'string' && action.ownerName.trim(),
  );

  /** @type {Array<{ accountId: string, displayName: string }>} */
  let users = [];
  if (hasOwner) {
    try {
      users = (await getJiraUsers()).users;
    } catch {
      users = [];
    }
  }

  return actions.map((action) => ({
    ...action,
    assigneeMatch: matchOwnerToJiraUsers(action.ownerName, users),
  }));
};
