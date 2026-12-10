import type { TranscriptData } from '../types/transcript';

export const createEmptyTranscript = (): TranscriptData => ({
  mode: 'empty',
  manualText: '',
  fileName: null,
  fileSizeLabel: null,
  file: null,
  content: '',
  source: null,
});
