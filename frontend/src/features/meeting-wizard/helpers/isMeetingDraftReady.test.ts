import { describe, expect, it } from 'vitest';
import type { MeetingAnalysisDraft } from '../types/meetingDraft';
import {
  getActionFieldErrors,
  isMeetingDraftReady,
} from './isMeetingDraftReady';

const baseDraft = (): MeetingAnalysisDraft => ({
  actions: [
    {
      id: 'action-1',
      summary: 'Valid action',
      description: 'Has description',
      ownerName: null,
      assignee: null,
      assigneeCandidates: [],
      dueDateText: null,
      dueDate: null,
      priority: null,
      status: 'candidate',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [],
      evidenceQuote: 'quote',
      reviewStatus: 'active',
    },
  ],
  decisions: [],
  risks: [],
  openQuestions: [],
});

describe('isMeetingDraftReady', () => {
  it('ignores field errors on rejected actions', () => {
    const draft = baseDraft();
    draft.actions[0] = {
      ...draft.actions[0]!,
      summary: '',
      description: '',
      reviewStatus: 'rejected',
    };

    expect(getActionFieldErrors(draft)).toEqual({});
    expect(
      isMeetingDraftReady(draft, { isValid: true, errors: [], warnings: [] }),
    ).toBe(true);
  });

  it('still validates active actions', () => {
    const draft = baseDraft();
    draft.actions[0] = {
      ...draft.actions[0]!,
      summary: '',
      reviewStatus: 'active',
    };

    expect(getActionFieldErrors(draft)['action-1']?.summary).toMatch(
      /required/i,
    );
    expect(
      isMeetingDraftReady(draft, { isValid: true, errors: [], warnings: [] }),
    ).toBe(false);
  });

  it('still blocks on backend validation errors', () => {
    const draft = baseDraft();
    expect(
      isMeetingDraftReady(draft, {
        isValid: false,
        errors: ['Evidence missing'],
        warnings: [],
      }),
    ).toBe(false);
  });

  it('allows progression when every item is rejected', () => {
    const draft = baseDraft();
    draft.actions[0] = {
      ...draft.actions[0]!,
      reviewStatus: 'rejected',
    };

    expect(
      isMeetingDraftReady(draft, { isValid: true, errors: [], warnings: [] }),
    ).toBe(true);
  });
});
