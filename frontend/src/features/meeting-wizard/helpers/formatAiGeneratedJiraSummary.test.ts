import { describe, expect, it } from 'vitest';
import {
  AI_GENERATED_JIRA_SUMMARY_PREFIX,
  formatAiGeneratedJiraSummary,
  JIRA_SUMMARY_MAX_LENGTH,
} from './formatAiGeneratedJiraSummary';

describe('formatAiGeneratedJiraSummary', () => {
  it('prefixes a plain summary', () => {
    expect(formatAiGeneratedJiraSummary('Prepare monitoring dashboard')).toBe(
      '[AI-generated] Prepare monitoring dashboard',
    );
  });

  it('does not double-prefix when the summary already starts with the prefix', () => {
    expect(
      formatAiGeneratedJiraSummary(
        '[AI-generated] Prepare monitoring dashboard',
      ),
    ).toBe('[AI-generated] Prepare monitoring dashboard');
  });

  it('preserves the prefix and truncates the original summary to 255 characters', () => {
    const longBody = 'A'.repeat(300);
    const result = formatAiGeneratedJiraSummary(longBody);

    expect(result.startsWith(AI_GENERATED_JIRA_SUMMARY_PREFIX)).toBe(true);
    expect(result.length).toBe(JIRA_SUMMARY_MAX_LENGTH);
    expect(result).toBe(
      `${AI_GENERATED_JIRA_SUMMARY_PREFIX}${'A'.repeat(
        JIRA_SUMMARY_MAX_LENGTH - AI_GENERATED_JIRA_SUMMARY_PREFIX.length,
      )}`,
    );
  });

  it('returns the prefix alone when the summary is empty or whitespace', () => {
    expect(formatAiGeneratedJiraSummary('')).toBe(
      AI_GENERATED_JIRA_SUMMARY_PREFIX,
    );
    expect(formatAiGeneratedJiraSummary('   ')).toBe(
      AI_GENERATED_JIRA_SUMMARY_PREFIX,
    );
  });
});
