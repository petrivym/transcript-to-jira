import { describe, expect, it } from 'vitest';
import { countWords } from './countWords';

describe('countWords', () => {
  it('counts words separated by whitespace', () => {
    expect(countWords('One two\nthree')).toBe(3);
  });

  it('returns zero for empty or whitespace-only input', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('  \n  ')).toBe(0);
  });

  it('trims leading and trailing whitespace before counting', () => {
    expect(countWords('  hello world  ')).toBe(2);
  });

  it('treats multiple spaces as a single separator', () => {
    expect(countWords('one   two\tthree')).toBe(3);
  });
});
