import { describe, expect, it } from 'vitest';
import {
  buildModelInfoRows,
  formatEffortLabel,
  formatModelLabel,
  formatStageModelLine,
} from './formatModelInfo';

describe('formatModelInfo', () => {
  it('maps known model IDs to readable labels', () => {
    expect(formatModelLabel('claude-haiku-5-5')).toBe('Claude Haiku 5.5');
    expect(formatModelLabel('claude-sonnet-5-5')).toBe('Claude Sonnet 5.5');
  });

  it('falls back to the raw model ID for unknown models', () => {
    expect(formatModelLabel('claude-unknown-model')).toBe(
      'claude-unknown-model',
    );
  });

  it('formats effort and stage lines from API modelInfo', () => {
    expect(formatEffortLabel('high')).toBe('High');
    expect(formatEffortLabel(null)).toBe('Default');
    expect(
      formatStageModelLine({
        modelId: 'claude-haiku-5-5',
        effort: 'high',
        status: 'completed',
      }),
    ).toBe('Claude Haiku 5.5 — Completed · Effort High');
  });

  it('builds review table rows from API modelInfo without hardcoding production defaults', () => {
    const rows = buildModelInfoRows({
      preValidation: {
        modelId: 'claude-custom-pre',
        status: 'completed',
      },
      analysis: {
        modelId: 'claude-custom-main',
        effort: 'medium',
        status: 'completed',
      },
    });

    expect(rows[0]?.model).toBe('claude-custom-pre');
    expect(rows[0]?.effort).toBe('Default');
    expect(rows[1]?.model).toBe('claude-custom-main');
    expect(rows[1]?.effort).toBe('Medium');
  });
});
