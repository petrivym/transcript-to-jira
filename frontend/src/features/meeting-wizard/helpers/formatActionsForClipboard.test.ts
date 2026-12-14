import { describe, expect, it } from 'vitest';
import type { EditableActionDraft } from '../types/meetingDraft';
import { formatActionsForClipboard } from './formatActionsForClipboard';

const action = (
  overrides: Partial<EditableActionDraft> = {},
): EditableActionDraft => ({
  id: 'action-1',
  summary: 'Investigate retries',
  description: 'Check backend retries',
  ownerName: 'Maria',
  dueDateText: 'Thursday',
  priority: 'High',
  status: 'confirmed',
  missingInformation: [],
  evidenceQuote: 'Maria: I will investigate.',
  reviewStatus: 'active',
  ...overrides,
});

describe('formatActionsForClipboard', () => {
  it('returns empty string for no actions', () => {
    expect(formatActionsForClipboard([])).toBe('');
  });

  it('formats selected actions as readable text', () => {
    const text = formatActionsForClipboard([
      action(),
      action({
        id: 'action-2',
        summary: 'Needs owner',
        ownerName: null,
        dueDateText: null,
        priority: null,
        status: 'candidate',
        evidenceQuote: '',
      }),
    ]);

    expect(text).toContain('1. Investigate retries');
    expect(text).toContain('Status: Committed');
    expect(text).toContain('Owner: Maria');
    expect(text).toContain('Due: Thursday');
    expect(text).toContain('2. Needs owner');
    expect(text).toContain('Owner: Unassigned');
    expect(text).toContain('Due: Not set');
    expect(text).toContain('Status: Needs owner');
  });
});
