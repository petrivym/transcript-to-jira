/** Applied only when building a Jira issue payload — never mutate analysis draft state. */
export const AI_GENERATED_JIRA_SUMMARY_PREFIX = '[AI-generated] ';

export const JIRA_SUMMARY_MAX_LENGTH = 255;

/**
 * Build a Jira Summary for an Action Item payload.
 * Prefixes with `[AI-generated] `, prevents duplicate prefixes, and
 * truncates to Jira's 255-character limit while keeping the prefix intact.
 */
export const formatAiGeneratedJiraSummary = (summary: string): string => {
  const prefix = AI_GENERATED_JIRA_SUMMARY_PREFIX;
  const body = summary.trim();
  const withoutDuplicatePrefix = body.startsWith(prefix)
    ? body.slice(prefix.length).trimStart()
    : body;

  const maxBodyLength = Math.max(0, JIRA_SUMMARY_MAX_LENGTH - prefix.length);
  const truncatedBody = withoutDuplicatePrefix.slice(0, maxBodyLength);

  return `${prefix}${truncatedBody}`;
};
