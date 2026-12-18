/**
 * @typedef {'completed' | 'failed' | 'not_started'} ClaudeStageStatus
 *
 * @typedef {{
 *   modelId: string,
 *   effort?: string | null,
 *   status: ClaudeStageStatus,
 * }} ClaudeStageModelInfo
 *
 * @typedef {{ analysis: ClaudeStageModelInfo }} ClaudeModelInfo
 */

/**
 * Build API modelInfo for the single analysis agent.
 *
 * @param {{
 *   analysisModelId: string,
 *   analysisEffort: string | null,
 *   analysisStatus: ClaudeStageStatus,
 * }} options
 * @returns {ClaudeModelInfo}
 */
export const buildClaudeModelInfo = ({
  analysisModelId,
  analysisEffort,
  analysisStatus,
}) => ({
  analysis: {
    modelId: analysisModelId,
    effort: analysisEffort,
    status: analysisStatus,
  },
});