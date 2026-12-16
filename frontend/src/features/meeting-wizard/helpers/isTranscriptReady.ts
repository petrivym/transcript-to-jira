import { TRANSCRIPT_CHAR_LIMIT } from '../constants/transcript';
import type { TranscriptData } from '../types/transcript';
import { isTxtFile } from './isTxtFile';

export const isTranscriptReady = (transcript: TranscriptData): boolean => {
  if (transcript.source === 'file') {
    return transcript.file != null && isTxtFile(transcript.file);
  }

  if (transcript.source === 'manual') {
    const text = transcript.manualText;
    return text.trim().length > 0 && text.length <= TRANSCRIPT_CHAR_LIMIT;
  }

  return false;
};
