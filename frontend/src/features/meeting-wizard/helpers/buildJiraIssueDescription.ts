import type {
  ActiveMeetingDraft,
  EditableActionDraft,
  ReviewableAcceptanceCriterion,
  ReviewableDecision,
  ReviewableOpenQuestion,
  ReviewableRisk,
} from '../types/meetingDraft';
import { formatAiGeneratedJiraSummary } from './formatAiGeneratedJiraSummary';

export interface AdfTextMark {
  type: 'strong' | 'em';
}

export interface AdfTextNode {
  type: 'text';
  text: string;
  marks?: AdfTextMark[];
}

export interface AdfHardBreakNode {
  type: 'hardBreak';
}

export type AdfInlineNode = AdfTextNode | AdfHardBreakNode;

export interface AdfParagraphNode {
  type: 'paragraph';
  content: AdfInlineNode[];
}

export interface AdfHeadingNode {
  type: 'heading';
  attrs: {
    level: 1 | 2 | 3 | 4 | 5 | 6;
  };
  content: AdfTextNode[];
}

export interface AdfListItemNode {
  type: 'listItem';
  content: AdfParagraphNode[];
}

export interface AdfBulletListNode {
  type: 'bulletList';
  content: AdfListItemNode[];
}

export interface AdfBlockquoteNode {
  type: 'blockquote';
  content: AdfParagraphNode[];
}

export type AdfBlockNode =
  | AdfHeadingNode
  | AdfParagraphNode
  | AdfBulletListNode
  | AdfBlockquoteNode;

export interface AdfDocument {
  type: 'doc';
  version: 1;
  content: AdfBlockNode[];
}

export interface BuiltJiraIssuePayload {
  clientId: string;
  issueTypeId: string;
  summary: string;
  description: AdfDocument;
  /** Priority name (e.g. "High"); the backend resolves the Jira priority id. */
  priority?: string;
  /** Jira accountId; omitted when Unassigned. */
  assigneeAccountId?: string;
  /** `YYYY-MM-DD`; sent as Jira's native Due Date, omitted when empty. */
  dueDate?: string;
}

const createHeading = (text: string): AdfHeadingNode => ({
  type: 'heading',
  attrs: { level: 3 },
  content: [{ type: 'text', text }],
});

const textToParagraphNodes = (rawText: string): AdfParagraphNode[] => {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return [];
  }

  const paragraphs = trimmed.split(/\r?\n\s*\r?\n/);
  const nodes: AdfParagraphNode[] = [];

  for (const paragraph of paragraphs) {
    const lines = paragraph.split(/\r?\n/);
    const inlineNodes: AdfInlineNode[] = [];

    lines.forEach((line, index) => {
      if (line.length > 0) {
        inlineNodes.push({ type: 'text', text: line });
      }
      if (index < lines.length - 1) {
        inlineNodes.push({ type: 'hardBreak' });
      }
    });

    if (inlineNodes.length > 0) {
      nodes.push({
        type: 'paragraph',
        content: inlineNodes,
      });
    }
  }

  return nodes;
};

const createLabeledParagraph = (
  label: string,
  value: string,
): AdfParagraphNode => ({
  type: 'paragraph',
  content: [
    { type: 'text', text: `${label}: `, marks: [{ type: 'strong' }] },
    { type: 'text', text: value },
  ],
});

const createBulletList = (items: AdfParagraphNode[][]): AdfBulletListNode => ({
  type: 'bulletList',
  content: items.map((paragraphs) => ({
    type: 'listItem',
    content: paragraphs,
  })),
});

const isActiveLinkedOutcome = (
  outcome: { reviewStatus: string; relatedActionIds: string[] },
  actionId: string,
): boolean =>
  outcome.reviewStatus !== 'rejected' &&
  Array.isArray(outcome.relatedActionIds) &&
  outcome.relatedActionIds.length > 0 &&
  outcome.relatedActionIds.includes(actionId);

const buildDecisionListItem = (
  decision: ReviewableDecision,
): AdfParagraphNode[] => {
  const paragraphs: AdfParagraphNode[] = [];
  const summary = decision.summary.trim();
  const description = decision.description.trim();
  const context = decision.context?.trim() ?? '';

  if (summary && description && summary !== description) {
    paragraphs.push({
      type: 'paragraph',
      content: [
        { type: 'text', text: `${summary}: `, marks: [{ type: 'strong' }] },
        { type: 'text', text: description },
      ],
    });
  } else if (summary || description) {
    paragraphs.push({
      type: 'paragraph',
      content: [{ type: 'text', text: summary || description }],
    });
  }

  if (context) {
    paragraphs.push(createLabeledParagraph('Context', context));
  }

  return paragraphs;
};

const buildRiskListItem = (risk: ReviewableRisk): AdfParagraphNode[] => {
  const paragraphs: AdfParagraphNode[] = [];
  const description = risk.description.trim();
  const impact = risk.impact?.trim() ?? '';
  const mitigation = risk.mitigation?.trim() ?? '';
  const ownerName = risk.ownerName?.trim() ?? '';

  if (description) {
    paragraphs.push(...textToParagraphNodes(description));
  }
  if (impact) {
    paragraphs.push(createLabeledParagraph('Impact', impact));
  }
  if (mitigation) {
    paragraphs.push(createLabeledParagraph('Mitigation', mitigation));
  }
  if (ownerName) {
    paragraphs.push(createLabeledParagraph('Owner', ownerName));
  }

  return paragraphs;
};

const buildOpenQuestionListItem = (
  question: ReviewableOpenQuestion,
): AdfParagraphNode[] => {
  const paragraphs: AdfParagraphNode[] = [];
  const text = question.question.trim();
  const context = question.context?.trim() ?? '';
  const ownerName = question.ownerName?.trim() ?? '';

  if (text) {
    paragraphs.push(...textToParagraphNodes(text));
  }
  if (context) {
    paragraphs.push(createLabeledParagraph('Context', context));
  }
  if (ownerName) {
    paragraphs.push(createLabeledParagraph('Owner', ownerName));
  }

  return paragraphs;
};

const buildAcceptanceCriterionListItem = (
  criterion: ReviewableAcceptanceCriterion,
): AdfParagraphNode[] => {
  const paragraphs: AdfParagraphNode[] = [];
  const description = criterion.description.trim();

  if (description) {
    paragraphs.push(...textToParagraphNodes(description));
  }

  return paragraphs;
};

/**
 * Build a structured Jira ADF Description for a single Action Item.
 * Uses `relatedActionIds` as the sole relationship source, excludes rejected
 * and unlinked outcomes, omits empty sections, and preserves original text.
 */
export const buildJiraIssueDescription = (
  action: EditableActionDraft,
  draft: ActiveMeetingDraft,
): AdfDocument => {
  const content: AdfBlockNode[] = [];

  // 1. Action description
  const descriptionParagraphs = textToParagraphNodes(action.description);
  if (descriptionParagraphs.length > 0) {
    content.push(createHeading('Action description'));
    content.push(...descriptionParagraphs);
  }

  // 2. Acceptance Criteria (nested on the Action; active only)
  const acceptanceCriteriaItems = (action.acceptanceCriteria ?? [])
    .filter((criterion) => criterion.reviewStatus !== 'rejected')
    .map(buildAcceptanceCriterionListItem)
    .filter((paragraphs) => paragraphs.length > 0);

  if (acceptanceCriteriaItems.length > 0) {
    content.push(createHeading('Acceptance Criteria'));
    content.push(createBulletList(acceptanceCriteriaItems));
  }

  // 3. Meeting details
  // The Owner is sent as Jira's native Assignee, so the text line is only kept
  // when the issue is Unassigned (preserving who the transcript named).
  // Priority is native too; Status is not exported.
  const detailItems: AdfParagraphNode[][] = [];
  if (!action.assignee && action.ownerName?.trim()) {
    detailItems.push([
      createLabeledParagraph('Owner', action.ownerName.trim()),
    ]);
  }
  // A picked date goes to Jira's native Due Date; only unresolved relative
  // wording from the transcript stays as text.
  if (!action.dueDate && action.dueDateText?.trim()) {
    detailItems.push([
      createLabeledParagraph('Due date', action.dueDateText.trim()),
    ]);
  }

  if (detailItems.length > 0) {
    content.push(createHeading('Meeting details'));
    content.push(createBulletList(detailItems));
  }

  // 4. Related Decisions (via relatedActionIds only)
  const relatedDecisions = draft.decisions
    .filter((decision) => isActiveLinkedOutcome(decision, action.id))
    .map(buildDecisionListItem)
    .filter((paragraphs) => paragraphs.length > 0);

  if (relatedDecisions.length > 0) {
    content.push(createHeading('Related Decisions'));
    content.push(createBulletList(relatedDecisions));
  }

  // 5. Related Risks & Blockers (via relatedActionIds only)
  const relatedRisks = draft.risks
    .filter((risk) => isActiveLinkedOutcome(risk, action.id))
    .map(buildRiskListItem)
    .filter((paragraphs) => paragraphs.length > 0);

  if (relatedRisks.length > 0) {
    content.push(createHeading('Related Risks & Blockers'));
    content.push(createBulletList(relatedRisks));
  }

  // 6. Related Open Questions (via relatedActionIds only)
  const relatedOpenQuestions = draft.openQuestions
    .filter((question) => isActiveLinkedOutcome(question, action.id))
    .map(buildOpenQuestionListItem)
    .filter((paragraphs) => paragraphs.length > 0);

  if (relatedOpenQuestions.length > 0) {
    content.push(createHeading('Related Open Questions'));
    content.push(createBulletList(relatedOpenQuestions));
  }

  // 7. Evidence: a Follow-up has no committed owner, so the transcript line that
  // established the need travels with the ticket.
  if (action.status === 'candidate') {
    const evidenceParagraphs = textToParagraphNodes(action.evidenceQuote ?? '');
    if (evidenceParagraphs.length > 0) {
      content.push(createHeading('Evidence'));
      content.push(...evidenceParagraphs);
    }
  }

  // 8. Missing Information
  const missingItems = action.missingInformation
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map((item): AdfParagraphNode[] => [
      { type: 'paragraph', content: [{ type: 'text', text: item }] },
    ]);

  if (missingItems.length > 0) {
    content.push(createHeading('Missing Information'));
    content.push(createBulletList(missingItems));
  }

  return {
    type: 'doc',
    version: 1,
    content,
  };
};

/**
 * Build the complete Jira issue creation payload item for an Action Item.
 * Shared by both UI preview and final Jira API submission.
 */
export const buildJiraIssuePayload = (
  action: EditableActionDraft,
  draft: ActiveMeetingDraft,
  issueTypeId: string,
): BuiltJiraIssuePayload => ({
  clientId: action.id,
  issueTypeId,
  summary: formatAiGeneratedJiraSummary(action.summary),
  description: buildJiraIssueDescription(action, draft),
  ...(action.priority ? { priority: action.priority } : {}),
  ...(action.assignee ? { assigneeAccountId: action.assignee.accountId } : {}),
  ...(action.dueDate ? { dueDate: action.dueDate } : {}),
});
