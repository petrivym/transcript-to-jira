/** Part of an Action card a validation warning can point to. */
export type ActionHighlightTarget =
  | 'ownerName'
  | 'dueDateText'
  | 'priority'
  | 'acceptanceCriteria'
  | 'card';

export interface ValidationWarningTarget {
  actionId: string;
  target: ActionHighlightTarget;
}

const ACTION_FIELD_WARNING_PATTERN = /^Action item "([^"]+)": (.*)$/s;
const CRITERION_DROPPED_PATTERN =
  /^(?:\[[A-Z_]+\]\s*)?Acceptance criterion .* on Action item "([^"]+)" was dropped/s;

/**
 * Work out which Action (and which field of it) a backend validation warning
 * is about. Returns null for warnings that are not tied to one Action, which
 * stay plain text.
 *
 * Recognised formats come from `analysis-business.validator.js`:
 *   Action item "action-3": Deadline was cleared because ...
 *   [INVALID_EVIDENCE] Acceptance criterion "criterion-10" on Action item "action-4" was dropped ...
 */
export const parseValidationWarning = (
  message: string,
): ValidationWarningTarget | null => {
  const criterionMatch = CRITERION_DROPPED_PATTERN.exec(message);
  if (criterionMatch) {
    return { actionId: criterionMatch[1], target: 'acceptanceCriteria' };
  }

  const fieldMatch = ACTION_FIELD_WARNING_PATTERN.exec(message);
  if (!fieldMatch) {
    return null;
  }

  const [, actionId, detail] = fieldMatch;
  if (detail.startsWith('Owner')) {
    return { actionId, target: 'ownerName' };
  }
  if (detail.startsWith('Deadline')) {
    return { actionId, target: 'dueDateText' };
  }
  if (detail.startsWith('Priority')) {
    return { actionId, target: 'priority' };
  }
  return { actionId, target: 'card' };
};
