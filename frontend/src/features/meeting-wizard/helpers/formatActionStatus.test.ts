import { describe, expect, it } from 'vitest';
import {
  formatActionStatusLabel,
  getActionStatusHelpText,
} from './formatActionStatus';

describe('formatActionStatus', () => {
  it('maps confirmed to Committed', () => {
    expect(formatActionStatusLabel('confirmed')).toBe('Committed');
    expect(getActionStatusHelpText('confirmed')).toMatch(/committed/i);
  });

  it('maps candidate to Needs owner', () => {
    expect(formatActionStatusLabel('candidate')).toBe('Needs owner');
    expect(getActionStatusHelpText('candidate')).toMatch(/no responsible person/i);
  });
});
