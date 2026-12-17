import { describe, expect, it } from 'vitest';
import type { MeetingAnalysisDraft } from '../types/meetingDraft';
import {
  getMeetingLevelOutcomes,
  getRelatedOutcomesForAction,
  groupOutcomesByAction,
  isMeetingLevelOutcome,
  resolveValidRelatedActionIds,
} from './groupOutcomesByAction';

const buildDraft = (): MeetingAnalysisDraft => ({
  actions: [
    {
      id: 'action-1',
      summary: 'Contact infrastructure',
      description: 'Resolve staging',
      ownerName: 'Priya',
      assignee: null,
      assigneeCandidates: [],
      dueDateText: null,
      dueDate: null,
      priority: null,
      status: 'confirmed',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [],
      evidenceQuote: 'Priya will contact infra.',
      reviewStatus: 'active',
    },
    {
      id: 'action-2',
      summary: 'Update runbook',
      description: 'Document staging failover',
      ownerName: 'Alex',
      assignee: null,
      assigneeCandidates: [],
      dueDateText: null,
      dueDate: null,
      priority: null,
      status: 'confirmed',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [],
      evidenceQuote: 'Alex will update the runbook.',
      reviewStatus: 'active',
    },
    {
      id: 'action-3',
      summary: 'Rejected action',
      description: 'Should not receive related context',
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
      evidenceQuote: 'Dropped.',
      reviewStatus: 'rejected',
    },
  ],
  decisions: [
    {
      id: 'decision-linked',
      summary: 'Use temporary staging',
      description: 'Until infra responds',
      context: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Use temporary staging.' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-shared',
      summary: 'Share status daily',
      description: 'Until resolved',
      context: null,
      relatedActionIds: ['action-1', 'action-2'],
      evidence: { quote: 'Share status daily.' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-meeting',
      summary: 'Keep Friday standup',
      description: 'General cadence',
      context: null,
      relatedActionIds: [],
      evidence: { quote: 'Keep Friday standup.' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-invalid',
      summary: 'Linked to missing action',
      description: 'Should stay meeting-level',
      context: null,
      relatedActionIds: ['missing-action'],
      evidence: { quote: 'Missing action link.' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-rejected',
      summary: 'Rejected decision',
      description: 'Hidden',
      context: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Rejected.' },
      reviewStatus: 'rejected',
    },
  ],
  risks: [
    {
      id: 'risk-linked',
      description: 'Staging unavailable',
      impact: 'Blocks testing',
      mitigation: null,
      ownerName: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Staging is down.' },
      reviewStatus: 'active',
    },
    {
      id: 'risk-only-rejected-action',
      description: 'Risk tied to rejected action',
      impact: 'Should surface meeting-level',
      mitigation: null,
      ownerName: null,
      relatedActionIds: ['action-3'],
      evidence: { quote: 'Risk on rejected action.' },
      reviewStatus: 'active',
    },
  ],
  openQuestions: [
    {
      id: 'question-linked',
      question: 'When will staging return?',
      context: null,
      relatedActionSummary: 'Contact infrastructure',
      ownerName: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'When will staging return?' },
      reviewStatus: 'active',
    },
    {
      id: 'question-meeting',
      question: 'Who owns release notes?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: [],
      evidence: { quote: 'Who owns release notes?' },
      reviewStatus: 'active',
    },
  ],
});

describe('resolveValidRelatedActionIds', () => {
  it('keeps only unique active action ids', () => {
    const active = new Set(['action-1', 'action-2']);
    expect(
      resolveValidRelatedActionIds(
        ['action-1', 'missing', 'action-2', 'action-1'],
        active,
      ),
    ).toEqual(['action-1', 'action-2']);
  });
});

describe('isMeetingLevelOutcome', () => {
  it('treats empty and invalid-only links as meeting-level', () => {
    const active = new Set(['action-1']);
    expect(isMeetingLevelOutcome([], active)).toBe(true);
    expect(isMeetingLevelOutcome(['missing'], active)).toBe(true);
    expect(isMeetingLevelOutcome(['action-1'], active)).toBe(false);
  });
});

describe('groupOutcomesByAction', () => {
  it('places a single-link outcome under the matching action only', () => {
    const grouped = groupOutcomesByAction(buildDraft());
    const action1 = grouped.actionsWithRelated.find(
      (item) => item.action.id === 'action-1',
    );
    const action2 = grouped.actionsWithRelated.find(
      (item) => item.action.id === 'action-2',
    );

    expect(action1?.related.decisions.map((item) => item.id)).toContain(
      'decision-linked',
    );
    expect(action2?.related.decisions.map((item) => item.id)).not.toContain(
      'decision-linked',
    );
    expect(action1?.related.risks.map((item) => item.id)).toEqual([
      'risk-linked',
    ]);
    expect(action1?.related.openQuestions.map((item) => item.id)).toEqual([
      'question-linked',
    ]);
    expect(action1?.related.decisions.map((item) => item.id)).toContain(
      'decision-rejected',
    );
  });

  it('places multi-link outcomes under each matching action without cloning draft state', () => {
    const draft = buildDraft();
    const grouped = groupOutcomesByAction(draft);
    const action1 = grouped.actionsWithRelated.find(
      (item) => item.action.id === 'action-1',
    );
    const action2 = grouped.actionsWithRelated.find(
      (item) => item.action.id === 'action-2',
    );

    const underAction1 = action1?.related.decisions.find(
      (item) => item.id === 'decision-shared',
    );
    const underAction2 = action2?.related.decisions.find(
      (item) => item.id === 'decision-shared',
    );

    expect(underAction1).toBeDefined();
    expect(underAction2).toBeDefined();
    expect(underAction1).toBe(underAction2);
    expect(underAction1).toBe(
      draft.decisions.find((item) => item.id === 'decision-shared'),
    );
    expect(
      draft.decisions.filter((item) => item.id === 'decision-shared'),
    ).toHaveLength(1);
  });

  it('keeps empty and invalid relatedActionIds in meeting-level outcomes', () => {
    const grouped = groupOutcomesByAction(buildDraft());
    const meetingDecisionIds = grouped.meetingLevel.decisions.map(
      (item) => item.id,
    );

    expect(meetingDecisionIds).toEqual(
      expect.arrayContaining(['decision-meeting', 'decision-invalid']),
    );
    expect(meetingDecisionIds).not.toContain('decision-linked');
    expect(meetingDecisionIds).not.toContain('decision-shared');
    expect(meetingDecisionIds).not.toContain('decision-rejected');

    const invalid = grouped.meetingLevel.decisions.find(
      (item) => item.id === 'decision-invalid',
    );
    expect(invalid?.relatedActionIds).toEqual(['missing-action']);

    expect(grouped.meetingLevel.openQuestions.map((item) => item.id)).toEqual([
      'question-meeting',
    ]);
  });

  it('keeps rejected actions and their linked outcomes in place', () => {
    const draft = buildDraft();
    const grouped = groupOutcomesByAction(draft);

    expect(grouped.actionsWithRelated.map((item) => item.action.id)).toEqual([
      'action-1',
      'action-2',
      'action-3',
    ]);

    const action3 = grouped.actionsWithRelated.find(
      (item) => item.action.id === 'action-3',
    );
    expect(action3?.action.reviewStatus).toBe('rejected');
    expect(action3?.related.risks.map((item) => item.id)).toContain(
      'risk-only-rejected-action',
    );
    expect(grouped.meetingLevel.risks.map((item) => item.id)).not.toContain(
      'risk-only-rejected-action',
    );
    expect(
      draft.risks.find((item) => item.id === 'risk-only-rejected-action')
        ?.relatedActionIds,
    ).toEqual(['action-3']);
  });

  it('keeps rejected outcomes under linked actions instead of meeting-level', () => {
    const grouped = groupOutcomesByAction(buildDraft());
    const relatedIds = grouped.actionsWithRelated.flatMap((item) =>
      item.related.decisions.map((decision) => decision.id),
    );

    expect(relatedIds).toContain('decision-rejected');
    expect(grouped.meetingLevel.decisions.map((item) => item.id)).not.toContain(
      'decision-rejected',
    );
  });
});

describe('getRelatedOutcomesForAction', () => {
  it('returns only outcomes linked to the action and excludes meeting-level ones', () => {
    const draft = buildDraft();
    const related = getRelatedOutcomesForAction(draft, 'action-1');

    expect(related.decisions.map((item) => item.id)).toEqual(
      expect.arrayContaining(['decision-linked', 'decision-shared']),
    );
    expect(related.decisions.map((item) => item.id)).not.toContain(
      'decision-meeting',
    );
    expect(related.decisions.map((item) => item.id)).not.toContain(
      'decision-invalid',
    );
    expect(
      getRelatedOutcomesForAction(draft, 'action-3').risks.map(
        (item) => item.id,
      ),
    ).toEqual(['risk-only-rejected-action']);
  });

  it('does not include meeting-level outcomes in unrelated action descriptions', () => {
    const draft = buildDraft();
    const relatedAction2 = getRelatedOutcomesForAction(draft, 'action-2');
    const meetingLevel = getMeetingLevelOutcomes(draft);

    expect(relatedAction2.decisions.map((item) => item.id)).toEqual([
      'decision-shared',
    ]);
    expect(relatedAction2.openQuestions).toEqual([]);
    expect(meetingLevel.decisions.map((item) => item.id)).toEqual(
      expect.arrayContaining(['decision-meeting', 'decision-invalid']),
    );
    expect(meetingLevel.openQuestions.map((item) => item.id)).toContain(
      'question-meeting',
    );
  });
});
