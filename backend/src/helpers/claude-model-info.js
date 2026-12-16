/**
 * @typedef {'completed' | 'failed' | 'not_started'} ClaudeStageStatus
 *
 * @typedef {{
 *   modelId: string,
 *   effort?: string | null,
 *   status: ClaudeStageStatus,
 * }} ClaudeStageModelInfo
 *
 * @typedef {{
 *   preValidation: ClaudeStageModelInfo,
 *   analysis: ClaudeStageModelInfo,
 * }} ClaudeModelInfo
 */

/**
 * Build API modelInfo from pipeline stage outcomes.
 *
 * @param {{
 *   preValidationModelId: string,
 *   analysisModelId: string,
 *   analysisEffort: string | null,
 *   preValidationStatus: ClaudeStageStatus,
 *   analysisStatus: ClaudeStageStatus,
 * }} options
 * @returns {ClaudeModelInfo}
 */
export const buildClaudeModelInfo = ({
  preValidationModelId,
  analysisModelId,
  analysisEffort,
  preValidationStatus,
  analysisStatus,
}) => ({
  preValidation: {
    modelId: preValidationModelId,
    status: preValidationStatus,
  },
  analysis: {
    modelId: analysisModelId,
    effort: analysisEffort,
    status: analysisStatus,
  },
});
