import { TRANSCRIPT_MAX_CHARACTERS } from '../../../shared/constants/transcript';

export const TRANSCRIPT_CHAR_LIMIT = TRANSCRIPT_MAX_CHARACTERS;

/** @deprecated Use TRANSCRIPT_CHAR_LIMIT. Kept for existing tests until they are updated. */
export const TRANSCRIPT_WORD_LIMIT = TRANSCRIPT_CHAR_LIMIT;

export const WIZARD_STEPS = [
  'Transcript',
  'Review outcomes',
  'Export results',
] as const;
