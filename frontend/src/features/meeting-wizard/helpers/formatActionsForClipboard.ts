import type { EditableActionDraft } from '../types/meetingDraft';
import { formatActionStatusLabel } from './formatActionStatus';

export const formatActionsForClipboard = (
  actions: EditableActionDraft[],
): string => {
  if (actions.length === 0) {
    return '';
  }

  return actions
    .map((action, index) => {
      const lines = [
        `${index + 1}. ${action.summary}`,
        `Status: ${formatActionStatusLabel(action.status)}`,
        `Owner: ${action.ownerName ?? 'Unassigned'}`,
        `Due: ${action.dueDateText ?? 'Not set'}`,
        `Priority: ${action.priority ?? 'Not set'}`,
        `Description: ${action.description}`,
      ];

      if (action.evidenceQuote.trim().length > 0) {
        lines.push(`Evidence: ${action.evidenceQuote}`);
      }

      return lines.join('\n');
    })
    .join('\n\n');
};
