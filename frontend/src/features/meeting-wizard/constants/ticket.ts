import type { TicketPriority } from '../../../shared/api';

export const PRIORITY_OPTIONS: Array<{
  label: string;
  value: TicketPriority | '';
}> = [
  { label: 'Not specified', value: '' },
  { label: 'Highest', value: 'Highest' },
  { label: 'High', value: 'High' },
  { label: 'Medium', value: 'Medium' },
  { label: 'Low', value: 'Low' },
];
