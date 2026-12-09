import { TRANSCRIPT_WORD_LIMIT } from '../constants/transcript';
import type { TranscriptData } from '../types/transcript';
import { countWords } from './countWords';

export const isTranscriptReady = (transcript: TranscriptData): boolean => {
  if (transcript.source === 'file') {
    return transcript.content.trim().length > 0;
  }

  if (transcript.source === 'manual') {
    const words = countWords(transcript.content);
    return words >= 1 && words <= TRANSCRIPT_WORD_LIMIT;
  }

  return false;
};
