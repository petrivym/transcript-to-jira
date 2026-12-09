import type { TranscriptData } from '../types/transcript';

export const createEmptyTranscript = (): TranscriptData => ({
  mode: 'empty',
  manualText: '',
  fileName: null,
  fileSizeLabel: null,
  content: '',
  source: null,
});
