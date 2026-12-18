import { describe, expect, it } from 'vitest';
import type { MeetingAnalysis } from '../../../shared/api';
import { createMeetingAnalysisDraft } from './createMeetingAnalysisDraft';

const sampleAnalysis = (): MeetingAnalysis => ({
  actions: [
    {
      id: 'action-42',
      summary: 'Ship fix',
      description: 'Ship the login fix',
      ownerName: 'Ada',
      dueDateText: 'Friday',
      priority: 'High',
      status: 'confirmed',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [
        {
          id: 'criterion-1',
          description: 'Login succeeds for valid credentials',
          evidence: { quote: 'Login must succeed for valid credentials.' },
        },
      ],
      evidence: { quote: 'Ada: I will ship the login fix by Friday.' },
    },
  ],
  decisions: [
    {
      id: 'decision-1',
      summary: 'Keep endpoint',
      description: 'Keep the old endpoint',
      context: null,
      relatedActionIds: ['action-42'],
      evidence: { quote: 'We keep the old endpoint.' },
    },
  ],
  risks: [
    {
      id: 'risk-1',
      description: 'Duplicate notifications',
      impact: 'User confusion',
      mitigation: null,
      ownerName: null,
      relatedActionIds: ['action-42'],
      evidence: { quote: 'Users report duplicates.' },
    },
  ],
  openQuestions: [
    {
      id: 'question-1',
      question: 'How many users?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: ['action-42'],
      evidence: { quote: 'How many users were affected?' },
    },
  ],
});

describe('createMeetingAnalysisDraft', () => {
  it('preserves API item IDs and initializes reviewStatus as active', () => {
    const draft = createMeetingAnalysisDraft(sampleAnalysis());

    expect(draft.actions[0]?.id).toBe('action-42');
    expect(draft.actions[0]?.reviewStatus).toBe('active');
    expect(draft.actions[0]?.dueDateText).toBe('Friday');
    expect(draft.decisions[0]?.id).toBe('decision-1');
    // AI links are attached by default; the user can remove them.
    expect(draft.decisions[0]?.relatedActionIds).toEqual(['action-42']);
    expect(draft.decisions[0]?.suggestedActionIds).toEqual(['action-42']);
    expect(draft.risks[0]?.reviewStatus).toBe('active');
    expect(draft.openQuestions[0]?.reviewStatus).toBe('active');
    expect(draft.actions[0]?.acceptanceCriteria[0]?.id).toBe('criterion-1');
    expect(draft.actions[0]?.acceptanceCriteria[0]?.reviewStatus).toBe(
      'active',
    );
  });
});
