import { describe, expect, it } from 'vitest';
import type {
  ActiveMeetingDraft,
  EditableActionDraft,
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
  ownerName: 'Alice',
  dueDateText: '2026-12-20',
  priority: 'High',
  status: 'confirmed',
  missingInformation: ['Confirm API rate limit'],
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
    const action = createAction('a1', {
      description: 'Migrate export endpoint.\nKeep backwards compatibility.',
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
      'Meeting details',
      'Related Decisions',
      'Related Risks & Blockers',
      'Related Open Questions',
      'Missing Information',
      'Evidence',
    ]);

    const serialized = JSON.stringify(adf);
    // Both matching decisions are included (not just the first)
    expect(serialized).toContain('Use streaming CSV');
    expect(serialized).toContain('Keep v1 route');
    // Risks, questions, missing info, and evidence preserved verbatim
    expect(serialized).toContain('Proxy timeout on slow clients');
    expect(serialized).toContain('Should exports include archived items?');
    expect(serialized).toContain('Confirm API rate limit');
    expect(serialized).toContain('Alice said she will handle this by Friday.');
    // No Markdown headings or HTML tags
    expect(serialized).not.toContain('###');
    expect(serialized).not.toContain('<h3>');
    expect(serialized).not.toContain('**');

    // Evidence uses blockquote node
    const blockquote = adf.content.find((node) => node.type === 'blockquote');
    expect(blockquote).toBeDefined();
  });

  it('uses relatedActionIds as the only relationship source and excludes rejected or unlinked outcomes', () => {
    const action = createAction('a1', { summary: 'Update billing flow' });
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
    expect(JSON.stringify(adf)).not.toContain('Rejected decision');
    expect(JSON.stringify(adf)).not.toContain('Unlinked decision');
    expect(JSON.stringify(adf)).not.toContain(
      'Question with relatedActionSummary only',
    );
  });

  it('includes shared outcomes linked to multiple actions and reflects edits everywhere', () => {
    const action1 = createAction('a1');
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

    const updatedDraft: ActiveMeetingDraft = {
      ...draft,
      decisions: [
        { ...sharedDecision, summary: 'Updated shared decision' },
      ],
    };

    expect(
      JSON.stringify(buildJiraIssueDescription(action1, updatedDraft)),
    ).toContain('Updated shared decision');
    expect(
      JSON.stringify(buildJiraIssueDescription(action2, updatedDraft)),
    ).toContain('Updated shared decision');
  });

  it('omits empty sections cleanly', () => {
    const minimalAction = createAction('a1', {
      description: '   ',
      ownerName: null,
      dueDateText: null,
      priority: null,
      missingInformation: ['   '],
      evidenceQuote: '',
    });
    const draft: ActiveMeetingDraft = {
      actions: [minimalAction],
      decisions: [],
      risks: [],
      openQuestions: [],
    };

    const adf = buildJiraIssueDescription(minimalAction, draft);
    expect(getHeadings(adf.content)).toEqual(['Meeting details']);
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
});
