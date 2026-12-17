import { describe, expect, it } from 'vitest';
import type { MeetingAnalysisDraft } from '../types/meetingDraft';
import { getActiveMeetingDraft } from './getActiveMeetingDraft';

const buildDraft = (): MeetingAnalysisDraft => ({
  actions: [
    {
      id: 'action-1',
      summary: 'Active action',
      description: 'Keep me',
      ownerName: 'Ada',
      assignee: null,
      assigneeCandidates: [],
      dueDateText: null,
      dueDate: null,
      priority: null,
      status: 'confirmed',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [
        {
          id: 'criterion-1',
          description: 'Active criterion',
          evidence: { quote: 'criterion quote' },
          reviewStatus: 'active',
        },
        {
          id: 'criterion-2',
          description: 'Rejected criterion',
          evidence: { quote: 'rejected criterion quote' },
          reviewStatus: 'rejected',
        },
      ],
      evidenceQuote: 'quote',
      reviewStatus: 'active',
    },
    {
      id: 'action-2',
      summary: 'Rejected action',
      description: 'Hide me',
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
      reviewStatus: 'rejected',
    },
  ],
  decisions: [
    {
      id: 'decision-1',
      summary: 'Decision',
      description: 'Desc',
      context: null,
      relatedActionIds: ['action-1', 'action-2'],
      evidence: { quote: 'decision quote' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-2',
      summary: 'Rejected decision',
      description: 'Desc',
      context: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'decision quote' },
      reviewStatus: 'rejected',
    },
  ],
  risks: [
    {
      id: 'risk-1',
      description: 'Risk',
      impact: null,
      mitigation: null,
      ownerName: null,
      relatedActionIds: ['action-2'],
      evidence: { quote: 'risk quote' },
      reviewStatus: 'active',
    },
  ],
  openQuestions: [
    {
      id: 'question-1',
      question: 'Question?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: ['action-1', 'action-2'],
      evidence: { quote: 'question quote' },
      reviewStatus: 'active',
    },
  ],
});

describe('getActiveMeetingDraft', () => {
  it('excludes rejected items and filters relatedActionIds in the projection only', () => {
    const draft = buildDraft();
    const active = getActiveMeetingDraft(draft);

    expect(active.actions.map((item) => item.id)).toEqual(['action-1']);
    expect(active.decisions.map((item) => item.id)).toEqual(['decision-1']);
    expect(active.decisions[0]?.relatedActionIds).toEqual(['action-1']);
    expect(active.risks[0]?.relatedActionIds).toEqual([]);
    expect(active.openQuestions[0]?.relatedActionIds).toEqual(['action-1']);
    expect(active.actions[0]?.acceptanceCriteria.map((item) => item.id)).toEqual(
      ['criterion-1'],
    );

    expect(draft.decisions[0]?.relatedActionIds).toEqual([
      'action-1',
      'action-2',
    ]);
    expect(draft.actions[0]?.acceptanceCriteria).toHaveLength(2);
    expect(draft.actions[1]?.reviewStatus).toBe('rejected');
  });

  it('restores relationship availability when the action is active again', () => {
    const draft = buildDraft();
    draft.actions[1] = {
      ...draft.actions[1]!,
      reviewStatus: 'active',
    };

    const active = getActiveMeetingDraft(draft);
    expect(active.decisions[0]?.relatedActionIds).toEqual([
      'action-1',
      'action-2',
    ]);
  });
});
