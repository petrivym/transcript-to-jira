import { analyzeTranscriptWithClaude } from './claude-analysis.service.js';
import { normalizeTranscript } from './transcript-normalization.service.js';
import { validateAnalysisBusinessRules } from '../validators/analysis-business.validator.js';

/**
 * Normalize transcript input, analyze with Claude, and apply business validation.
 *
 * @param {{ transcript: string, source: 'text' | 'file' }} payload
 */
export const processTranscriptInput = async ({ transcript, source }) => {
  const canonicalTranscript = normalizeTranscript(transcript);
  const { analysis, usage, cost } =
    await analyzeTranscriptWithClaude(canonicalTranscript);
  const validation = validateAnalysisBusinessRules(
    canonicalTranscript,
    analysis,
  );

  return {
    success: true,
    data: {
      transcript: canonicalTranscript,
      source,
      characterCount: canonicalTranscript.length,
      analysis: validation.analysis,
      validation: {
        isValid: validation.isValid,
        errors: validation.errors,
        warnings: validation.warnings,
      },
      usage,
      cost,
    },
  };
};
