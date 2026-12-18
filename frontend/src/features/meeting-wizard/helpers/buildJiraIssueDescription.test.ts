import { describe, expect, it } from 'vitest';
import type {
  ActiveMeetingDraft,
  EditableActionDraft,
  ReviewableAcceptanceCriterion,
  ReviewableDecision,
  ReviewableOpenQuestion,
  ReviewableRisk,
} from '../types/meetingDraft';
import {
  buildJiraIssueDescription,
  buildJiraIssuePayload,
  type AdfBlockNode,
} from './buildJiraIssueDescription';

const createAction = (
  id: string,
  overrides: Partial<EditableActionDraft> = {},
): EditableActionDraft => ({
  id,
  summary: `Action ${id}`,
  description: `Description for ${id}`,
  assignee: null,
  assigneeCandidates: [],
  ownerName: 'Alice',
  dueDateText: '2026-12-20',
  dueDate: null,
  priority: 'High',
  status: 'confirmed',
  jiraIssueType: 'Task',
  missingInformation: ['Confirm API rate limit'],
  acceptanceCriteria: [],
  evidenceQuote: 'Alice said she will handle this by Friday.',
  reviewStatus: 'active',
  ...overrides,
});

const getHeadings = (content: AdfBlockNode[]): string[] =>
  content
    .filter((node) => node.type === 'heading')
    .map((node) => node.content.map((t) => t.text).join(''));

describe('buildJiraIssueDescription', () => {
  it('builds valid Jira ADF with all 7 sections and preserves original text without Markdown or HTML', () => {
    const criterion: ReviewableAcceptanceCriterion = {
      id: 'c1',
      description: 'Exports complete without timeout',
      evidence: { quote: 'Exports must complete without timeout.' },
      reviewStatus: 'active',
    };
    const action = createAction('a1', {
      description: 'Migrate export endpoint.\nKeep backwards compatibility.',
      acceptanceCriteria: [criterion],
    });
    const decision1: ReviewableDecision = {
      id: 'd1',
      summary: 'Use streaming CSV',
      description: 'Avoid buffering full exports in memory.',
      context: 'Large enterprise tenants',
      relatedActionIds: ['a1'],
      evidence: { quote: 'Let us stream CSV rows directly.' },
      reviewStatus: 'active',
    };
    const decision2: ReviewableDecision = {
      id: 'd2',
      summary: 'Keep v1 route',
      description: 'Do not break existing integrations.',
      context: null,
      relatedActionIds: ['a1'],
      evidence: { quote: '' },
      reviewStatus: 'active',
    };
    const risk: ReviewableRisk = {
      id: 'r1',
      description: 'Proxy timeout on slow clients',
      impact: 'Downloads may abort mid-stream',
      mitigation: 'Increase idle timeout to 120s',
      ownerName: 'Bob',
      relatedActionIds: ['a1'],
      evidence: { quote: 'Nginx times out after 60s.' },
      reviewStatus: 'active',
    };
    const question: ReviewableOpenQuestion = {
      id: 'q1',
      question: 'Should exports include archived items?',
      context: 'Compliance team asked previously',
      relatedActionSummary: null,
      ownerName: 'Carol',
      relatedActionIds: ['a1'],
      evidence: { quote: 'Do we include archived records?' },
      reviewStatus: 'active',
    };

    const draft: ActiveMeetingDraft = {
      actions: [action],
      decisions: [decision1, decision2],
      risks: [risk],
      openQuestions: [question],
    };

    const adf = buildJiraIssueDescription(action, draft);

    expect(adf.type).toBe('doc');
    expect(adf.version).toBe(1);
    expect(getHeadings(adf.content)).toEqual([
      'Action description',
      'Acceptance Criteria',
      'Meeting details',
      'Related Decisions',
      'Related Risks & Blockers',
      'Related Open Questions',
      'Missing Information',
    ]);

    const serialized = JSON.stringify(adf);
    expect(serialized).toContain('Use streaming CSV');
    expect(serialized).toContain('Keep v1 route');
    expect(serialized).toContain('Proxy timeout on slow clients');
    expect(serialized).toContain('Should exports include archived items?');
    expect(serialized).toContain('Exports complete without timeout');
    expect(serialized).toContain('Confirm API rate limit');
    expect(serialized).not.toContain('###');
    expect(serialized).not.toContain('<h3>');
    expect(serialized).not.toContain('**');
  });

  it('uses relatedActionIds as the only relationship source and excludes rejected or unlinked outcomes', () => {
    const action = createAction('a1', {
      summary: 'Update billing flow',
      acceptanceCriteria: [
        {
          id: 'c-rejected',
          description: 'Rejected criterion',
          evidence: { quote: 'Rejected criterion quote' },
          reviewStatus: 'rejected',
        },
      ],
    });
    const draft: ActiveMeetingDraft = {
      actions: [action],
      decisions: [
        {
          id: 'd-rejected',
          summary: 'Rejected decision',
          description: 'Should not appear',
          context: null,
          relatedActionIds: ['a1'],
          evidence: { quote: '' },
          reviewStatus: 'rejected',
        },
        {
          id: 'd-unlinked',
          summary: 'Unlinked decision',
          description: 'No action links',
          context: null,
          relatedActionIds: [],
          evidence: { quote: '' },
          reviewStatus: 'active',
        },
      ],
      risks: [
        {
          id: 'r-other',
          description: 'Risk for another action',
          impact: null,
          mitigation: null,
          ownerName: null,
          relatedActionIds: ['a2'],
          evidence: { quote: '' },
          reviewStatus: 'active',
        },
      ],
      openQuestions: [
        {
          id: 'q-summary-only',
          question: 'Question with relatedActionSummary only',
          context: null,
          relatedActionSummary: 'Update billing flow',
          ownerName: null,
          relatedActionIds: [],
          evidence: { quote: '' },
          reviewStatus: 'active',
        },
      ],
    };

    const adf = buildJiraIssueDescription(action, draft);
    const headings = getHeadings(adf.content);

    expect(headings).not.toContain('Related Decisions');
    expect(headings).not.toContain('Related Risks & Blockers');
    expect(headings).not.toContain('Related Open Questions');
    expect(headings).not.toContain('Acceptance Criteria');
    expect(JSON.stringify(adf)).not.toContain('Rejected decision');
    expect(JSON.stringify(adf)).not.toContain('Unlinked decision');
    expect(JSON.stringify(adf)).not.toContain(
      'Question with relatedActionSummary only',
    );
    expect(JSON.stringify(adf)).not.toContain('Rejected criterion');
  });

  it('includes nested acceptance criteria edits on the action and shared decisions across actions', () => {
    const criterion: ReviewableAcceptanceCriterion = {
      id: 'c1',
      description: 'Original criterion',
      evidence: { quote: 'Criterion evidence' },
      reviewStatus: 'active',
    };
    const action1 = createAction('a1', {
      acceptanceCriteria: [criterion],
    });
    const action2 = createAction('a2');
    const sharedDecision: ReviewableDecision = {
      id: 'd-shared',
      summary: 'Original shared decision',
      description: 'Applies to both tasks',
      context: null,
      relatedActionIds: ['a1', 'a2'],
      evidence: { quote: '' },
      reviewStatus: 'active',
    };

    const draft: ActiveMeetingDraft = {
      actions: [action1, action2],
      decisions: [sharedDecision],
      risks: [],
      openQuestions: [],
    };

    expect(
      JSON.stringify(buildJiraIssueDescription(action1, draft)),
    ).toContain('Original shared decision');
    expect(
      JSON.stringify(buildJiraIssueDescription(action2, draft)),
    ).toContain('Original shared decision');
    expect(
      JSON.stringify(buildJiraIssueDescription(action1, draft)),
    ).toContain('Original criterion');
    expect(
      JSON.stringify(buildJiraIssueDescription(action2, draft)),
    ).not.toContain('Original criterion');

    const updatedAction1 = {
      ...action1,
      acceptanceCriteria: [
        { ...criterion, description: 'Updated criterion' },
      ],
    };
    const updatedDraft: ActiveMeetingDraft = {
      ...draft,
      actions: [updatedAction1, action2],
      decisions: [
        { ...sharedDecision, summary: 'Updated shared decision' },
      ],
    };

    expect(
      JSON.stringify(buildJiraIssueDescription(updatedAction1, updatedDraft)),
    ).toContain('Updated shared decision');
    expect(
      JSON.stringify(buildJiraIssueDescription(action2, updatedDraft)),
    ).toContain('Updated shared decision');
    expect(
      JSON.stringify(buildJiraIssueDescription(updatedAction1, updatedDraft)),
    ).toContain('Updated criterion');
  });

  it('omits empty sections cleanly', () => {
    const minimalAction = createAction('a1', {
      description: '   ',
      ownerName: null,
      dueDateText: null,
      priority: null,
      missingInformation: ['   '],
      acceptanceCriteria: [],
      evidenceQuote: '',
    });
    const draft: ActiveMeetingDraft = {
      actions: [minimalAction],
      decisions: [],
      risks: [],
      openQuestions: [],
    };

    const adf = buildJiraIssueDescription(minimalAction, draft);
    // Status is no longer exported, so nothing remains once owner/due date are empty.
    expect(getHeadings(adf.content)).toEqual([]);
  });

  it('adds [AI-generated] prefix exactly once in buildJiraIssuePayload', () => {
    const action = createAction('a1', {
      summary: '[AI-generated] Already prefixed',
    });
    const draft: ActiveMeetingDraft = {
      actions: [action],
      decisions: [],
      risks: [],
      openQuestions: [],
    };

    const payload = buildJiraIssuePayload(action, draft, '10043');
    expect(payload.summary).toBe('[AI-generated] Already prefixed');
    expect(payload.description).toEqual(
      buildJiraIssueDescription(action, draft),
    );
  });

  describe('Follow-up tickets (candidate Actions)', () => {
    const followUp = (overrides: Partial<EditableActionDraft> = {}) =>
      createAction('a1', {
        summary: 'Update the API documentation',
        description: 'Update the API documentation before the release.',
        ownerName: null,
        dueDateText: 'before the release',
        priority: null,
        status: 'candidate',
        missingInformation: ['Responsible person'],
        evidenceQuote:
          'Sarah: We need to update the API documentation before the release.',
        ...overrides,
      });
    const draftOf = (action: EditableActionDraft): ActiveMeetingDraft => ({
      actions: [action],
      decisions: [],
      risks: [],
      openQuestions: [],
    });

    it('preserves the transcript evidence and the missing information (TS-05)', () => {
      const action = followUp();
      const adf = buildJiraIssueDescription(action, draftOf(action));
      const text = JSON.stringify(adf);

      expect(getHeadings(adf.content)).toEqual(
        expect.arrayContaining(['Evidence', 'Missing Information']),
      );
      expect(text).toContain(
        'Sarah: We need to update the API documentation before the release.',
      );
      expect(text).toContain('Responsible person');
      // Unassigned and no picked date: the transcript wording stays as text.
      expect(text).toContain('before the release');
    });

    it('keeps evidence and missing information for an ownerless Follow-up with no deadline (TS-09)', () => {
      const action = followUp({
        summary: 'Review the deployment configuration',
        description: 'Review the deployment configuration.',
        dueDateText: null,
        evidenceQuote:
          'Sarah: Someone needs to review the deployment configuration.',
      });
      const adf = buildJiraIssueDescription(action, draftOf(action));

      expect(getHeadings(adf.content)).toEqual([
        'Action description',
        'Evidence',
        'Missing Information',
      ]);
    });

    it('does not add an Evidence section to a confirmed Action', () => {
      const action = createAction('a1');
      const adf = buildJiraIssueDescription(action, draftOf(action));

      expect(getHeadings(adf.content)).not.toContain('Evidence');
    });
  });});
