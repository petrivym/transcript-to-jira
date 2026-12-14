import type { ActionStatus } from '../types/meetingDraft';

const ACTION_STATUS_LABELS: Record<ActionStatus, string> = {
  confirmed: 'Committed',
  candidate: 'Needs owner',
};

const ACTION_STATUS_HELP: Record<ActionStatus, string> = {
  confirmed:
    'A participant explicitly committed to the task, or responsibility was clearly assigned.',
  candidate:
    'The work was identified during the meeting, but no responsible person has been explicitly assigned.',
};

export const formatActionStatusLabel = (status: ActionStatus): string =>
  ACTION_STATUS_LABELS[status] ?? status;

export const getActionStatusHelpText = (status: ActionStatus): string =>
  ACTION_STATUS_HELP[status] ?? '';
