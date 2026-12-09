import { describe, expect, it } from 'vitest';
import { isTxtFile } from './isTxtFile';

describe('isTxtFile', () => {
  it('accepts .txt files regardless of case', () => {
    expect(
      isTxtFile(new File(['a'], 'notes.txt', { type: 'text/plain' })),
    ).toBe(true);
    expect(
      isTxtFile(new File(['a'], 'NOTES.TXT', { type: 'text/plain' })),
    ).toBe(true);
  });

  it('rejects non-txt files', () => {
    expect(
      isTxtFile(new File(['a'], 'notes.md', { type: 'text/markdown' })),
    ).toBe(false);
    expect(
      isTxtFile(new File(['a'], 'notes.pdf', { type: 'application/pdf' })),
    ).toBe(false);
  });
});
