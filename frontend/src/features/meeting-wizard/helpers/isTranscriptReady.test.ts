import { describe, expect, it } from 'vitest';
import { TRANSCRIPT_CHAR_LIMIT } from '../constants/transcript';
import { createEmptyTranscript } from './createEmptyTranscript';
import { isTranscriptReady } from './isTranscriptReady';

describe('isTranscriptReady', () => {
  it('returns false for empty transcript state', () => {
    expect(isTranscriptReady(createEmptyTranscript())).toBe(false);
  });

  it('returns true for valid manual input within the character limit', () => {
    expect(
      isTranscriptReady({
        ...createEmptyTranscript(),
        mode: 'manual-input',
        source: 'manual',
        manualText: 'Hello meeting notes',
        content: 'Hello meeting notes',
      }),
    ).toBe(true);
  });

  it('returns false when manual input exceeds the character limit', () => {
    const text = 'a'.repeat(TRANSCRIPT_CHAR_LIMIT + 1);

    expect(
      isTranscriptReady({
        ...createEmptyTranscript(),
        mode: 'manual-input',
        source: 'manual',
        manualText: text,
        content: text,
      }),
    ).toBe(false);
  });

  it('returns true for a loaded .txt file without applying the character limit', () => {
    const words = Array.from(
      { length: TRANSCRIPT_CHAR_LIMIT + 50 },
      (_, index) => `word${index}`,
    ).join(' ');
    const file = new File([words], 'long.txt', { type: 'text/plain' });

    expect(
      isTranscriptReady({
        ...createEmptyTranscript(),
        mode: 'file-loaded',
        source: 'file',
        fileName: 'long.txt',
        file,
        content: words,
      }),
    ).toBe(true);
  });

  it('returns false for a file source without a File object', () => {
    expect(
      isTranscriptReady({
        ...createEmptyTranscript(),
        mode: 'file-loaded',
        source: 'file',
        fileName: 'empty.txt',
        content: '   ',
      }),
    ).toBe(false);
  });
});
