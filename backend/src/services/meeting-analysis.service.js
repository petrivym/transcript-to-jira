import { normalizeTranscript } from './transcript-normalization.service.js';

/**
 * Validate/normalize transcript input. Claude analysis is intentionally out of scope.
 *
 * @param {{ transcript: string, source: 'text' | 'file' }} payload
 * @returns {{
 *   success: true,
 *   data: {
 *     transcript: string,
 *     source: 'text' | 'file',
 *     characterCount: number,
 *   },
 * }}
 */
export const processTranscriptInput = ({ transcript, source }) => {
  const canonicalTranscript = normalizeTranscript(transcript);

  return {
    success: true,
    data: {
      transcript: canonicalTranscript,
      source,
      characterCount: canonicalTranscript.length,
    },
  };
};
