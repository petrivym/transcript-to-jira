import type { ReviewableAcceptanceCriterion } from '../types/meetingDraft';

/**
 * Helpers for the single-card Acceptance Criteria editor on Step 2.
 *
 * The canonical data stays one `ReviewableAcceptanceCriterion` per criterion
 * (id, description, evidence quote). The card edits two parallel bulleted
 * lists, Description and Evidence, whose lines map to criteria by position.
 */

const BULLET = '• ';
const BULLET_PREFIX_PATTERN = /^•\s?/;

/** Single-line display form of a value (inner line breaks become spaces). */
export const toListItemText = (value: string): string =>
  value.replace(/\s*\r?\n\s*/g, ' ').trim();

export const formatBulletList = (items: string[]): string =>
  items.map((item) => `${BULLET}${item}`).join('\n');

/** One entry per line; our bullet prefix is stripped, other text is kept as typed. */
export const parseBulletList = (text: string): string[] =>
  text.split(/\r?\n/).map((line) => line.replace(BULLET_PREFIX_PATTERN, ''));

export const formatCriteriaDescriptions = (
  criteria: ReviewableAcceptanceCriterion[],
): string =>
  formatBulletList(criteria.map((item) => toListItemText(item.description)));

export const formatCriteriaEvidence = (
  criteria: ReviewableAcceptanceCriterion[],
): string =>
  formatBulletList(criteria.map((item) => toListItemText(item.evidence.quote)));

const isEmptyCriterion = (item: ReviewableAcceptanceCriterion): boolean =>
  item.description.trim().length === 0 && item.evidence.quote.trim().length === 0;

const createUniqueId = (usedIds: Set<string>, prefix: string): string => {
  let counter = 1;
  while (usedIds.has(`${prefix}-${counter}`)) {
    counter += 1;
  }
  const id = `${prefix}-${counter}`;
  usedIds.add(id);
  return id;
};

const rebuildCriteria = (
  current: ReviewableAcceptanceCriterion[],
  lines: string[],
  actionId: string,
  applyLine: (
    existing: ReviewableAcceptanceCriterion | undefined,
    line: string,
  ) => Pick<ReviewableAcceptanceCriterion, 'description' | 'evidence'>,
): ReviewableAcceptanceCriterion[] => {
  const usedIds = new Set(current.map((item) => item.id));
  const length = Math.max(lines.length, current.length);

  const rebuilt = Array.from({ length }, (_, index) => {
    const existing = current[index];
    const line = lines[index] ?? null;
    const base = existing
      ? { description: existing.description, evidence: existing.evidence }
      : { description: '', evidence: { quote: '' } };
    const next = line === null ? base : applyLine(existing, line);

    return {
      id:
        existing?.id ?? createUniqueId(usedIds, `${actionId}-edited-criterion`),
      description: next.description,
      evidence: next.evidence,
      reviewStatus: existing?.reviewStatus ?? ('active' as const),
    };
  });

  // Drop trailing blank entries, but keep at least one so the card stays visible.
  let end = rebuilt.length;
  while (end > 1 && isEmptyCriterion(rebuilt[end - 1])) {
    end -= 1;
  }
  return rebuilt.slice(0, end);
};

/** Apply an edit of the Description list; evidence quotes are left untouched. */
export const applyDescriptionListEdit = (
  current: ReviewableAcceptanceCriterion[],
  text: string,
  actionId: string,
): ReviewableAcceptanceCriterion[] =>
  rebuildCriteria(
    current,
    parseBulletList(text),
    actionId,
    (existing, line) => {
      const trimmed = line.trim();
      const unchanged =
        existing !== undefined &&
        trimmed === toListItemText(existing.description);
      return {
        description: unchanged ? existing.description : trimmed,
        evidence: existing?.evidence ?? { quote: '' },
      };
    },
  );

/**
 * Apply an edit of the Evidence list. A line that still equals the displayed
 * form of the original quote keeps the original quote text exactly.
 */
export const applyEvidenceListEdit = (
  current: ReviewableAcceptanceCriterion[],
  text: string,
  actionId: string,
): ReviewableAcceptanceCriterion[] =>
  rebuildCriteria(
    current,
    parseBulletList(text),
    actionId,
    (existing, line) => {
      const trimmed = line.trim();
      const unchanged =
        existing !== undefined &&
        trimmed === toListItemText(existing.evidence.quote);
      return {
        description: existing?.description ?? '',
        evidence: { quote: unchanged ? existing.evidence.quote : trimmed },
      };
    },
  );
