import { describe, expect, it } from 'vitest';
import { TRANSCRIPT_WORD_LIMIT } from '../constants/transcript';
import { createEmptyTranscript } from './createEmptyTranscript';
import { isTranscriptReady } from './isTranscriptReady';

describe('isTranscriptReady', () => {
  it('returns false for empty transcript state', () => {
    expect(isTranscriptReady(createEmptyTranscript())).toBe(false);
  });

  it('returns true for valid manual input within the word limit', () => {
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

  it('returns false when manual input exceeds the word limit', () => {
    const words = Array.from(
      { length: TRANSCRIPT_WORD_LIMIT + 1 },
      (_, index) => `word${index}`,
    ).join(' ');

    expect(
      isTranscriptReady({
        ...createEmptyTranscript(),
        mode: 'manual-input',
        source: 'manual',
        manualText: words,
        content: words,
      }),
    ).toBe(false);
  });

  it('returns true for a loaded non-empty file without applying the word limit', () => {
    const words = Array.from(
      { length: TRANSCRIPT_WORD_LIMIT + 50 },
      (_, index) => `word${index}`,
    ).join(' ');

    expect(
      isTranscriptReady({
        ...createEmptyTranscript(),
        mode: 'file-loaded',
        source: 'file',
        fileName: 'long.txt',
        content: words,
      }),
    ).toBe(true);
  });

  it('returns false for an empty file content', () => {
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
