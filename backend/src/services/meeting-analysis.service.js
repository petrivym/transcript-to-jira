import { env } from '../config/env.js';
import { ERROR_CODES, ERROR_MESSAGES } from '../constants/errors.js';
import { AppError, createAppError } from '../errors/app-error.js';
import {
  buildAiUsageErrorDetails,
  mergeAiUsageErrorDetails,
} from '../helpers/ai-usage-error-details.js';
import { toPublicClaudeCost } from '../helpers/calculate-claude-cost.js';
import { buildClaudeModelInfo } from '../helpers/claude-model-info.js';
import {
  combineClaudeCost,
  combineClaudeUsage,
} from '../helpers/combine-claude-usage.js';
import { buildJiraUserRoster } from '../prompts/meeting-analysis.prompt.js';
import { validateAnalysisBusinessRules } from '../validators/analysis-business.validator.js';
import { analyzeTranscriptWithClaude } from './claude-analysis.service.js';
import {
  attachAssigneeMatches,
  loadJiraUsersSafely,
} from './jira-owner-matching.service.js';
import { normalizeTranscript } from './transcript-normalization.service.js';
import { prevalidateTranscriptWithClaude } from './transcript-prevalidation.service.js';

/**
 * Normalize transcript, pre-validate with Haiku, analyze with configured model, validate.
 *
 * @param {{ transcript: string, source: 'text' | 'file' }} payload
 */
export const processTranscriptInput = async ({ transcript, source }) => {
  const canonicalTranscript = normalizeTranscript(transcript);
  const analysisModelId = env.CLAUDE_MODEL;
  const analysisEffort = env.CLAUDE_ANALYSIS_EFFORT;

  let preValidation;
  try {
    preValidation = await prevalidateTranscriptWithClaude(
      canonicalTranscript,
    );
  } catch (error) {
    if (error instanceof AppError) {
      throw createAppError(error.code, error.message, error.statusCode, {
        ...(error.details && typeof error.details === 'object'
          ? error.details
          : {}),
        modelInfo: buildClaudeModelInfo({
          preValidationModelId: env.CLAUDE_PREVALIDATION_MODEL,
          analysisModelId,
          analysisEffort,
          preValidationStatus: 'failed',
          analysisStatus: 'not_started',
        }),
      });
    }
    throw error;
  }

  const preValidationStage = {
    usage: preValidation.usage,
    cost: preValidation.cost,
    status: preValidation.status,
    reason: preValidation.reason,
    modelId: preValidation.modelId,
  };

  if (preValidation.status === 'invalid') {
    throw createAppError(
      ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION,
      ERROR_MESSAGES[ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION],
      undefined,
      {
        ...buildAiUsageErrorDetails({
          preValidation: preValidationStage,
          analysis: null,
        }),
        modelInfo: buildClaudeModelInfo({
          preValidationModelId: preValidation.modelId,
          analysisModelId,
          analysisEffort,
          preValidationStatus: 'completed',
          analysisStatus: 'not_started',
        }),
      },
    );
  }

  let analysisUsage;
  let analysisCost;
  let analysis;
  let analysisResultModelId;
  let analysisResultEffort;
  // Jira users let the model link a named owner to a real user (verified later).
  // Never throws: without Jira the list is empty.
  const jiraRoster = buildJiraUserRoster(await loadJiraUsersSafely());

  try {
    const result = await analyzeTranscriptWithClaude(canonicalTranscript, {
      jiraRoster,
    });
    analysis = result.analysis;
    analysisUsage = result.usage;
    analysisCost = result.cost;
    analysisResultModelId = result.modelId;
    analysisResultEffort = result.effort;
  } catch (error) {
    if (error instanceof AppError) {
      throw createAppError(
        error.code,
        error.message,
        error.statusCode,
        {
          ...mergeAiUsageErrorDetails(error.details, preValidationStage),
          modelInfo: buildClaudeModelInfo({
            preValidationModelId: preValidation.modelId,
            analysisModelId,
            analysisEffort,
            preValidationStatus: 'completed',
            analysisStatus: 'failed',
          }),
        },
      );
    }

    throw error;
  }

  const validation = validateAnalysisBusinessRules(
    canonicalTranscript,
    analysis,
  );

  const analysisWithAssignees =
    validation.analysis && Array.isArray(validation.analysis.actions)
      ? {
          ...validation.analysis,
          actions: attachAssigneeMatches(validation.analysis.actions, jiraRoster),
        }
      : validation.analysis;

  // Primary = analysis so combined usage.model stays the main analyzer ID.
  const usage = combineClaudeUsage(analysisUsage, preValidation.usage);
  const cost = combineClaudeCost(analysisCost, preValidation.cost);

  return {
    success: true,
    data: {
      transcript: canonicalTranscript,
      source,
      characterCount: canonicalTranscript.length,
      analysis: analysisWithAssignees,
      validation: {
        isValid: validation.isValid,
        errors: validation.errors,
        warnings: validation.warnings,
      },
      preValidation: {
        status: preValidation.status,
        reason: preValidation.reason,
      },
      usage,
      cost,
      usageBreakdown: {
        preValidation: preValidation.usage,
        analysis: analysisUsage,
      },
      costBreakdown: {
        preValidation: toPublicClaudeCost(preValidation.cost),
        analysis: toPublicClaudeCost(analysisCost),
      },
      modelInfo: buildClaudeModelInfo({
        preValidationModelId: preValidation.modelId,
        analysisModelId: analysisResultModelId,
        analysisEffort: analysisResultEffort,
        preValidationStatus: 'completed',
        analysisStatus: 'completed',
      }),
    },
  };
};
