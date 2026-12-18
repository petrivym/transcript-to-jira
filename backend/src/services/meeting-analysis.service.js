import { env } from '../config/env.js';
import { ERROR_CODES, ERROR_MESSAGES } from '../constants/errors.js';
import { AppError, createAppError } from '../errors/app-error.js';
import { toPublicClaudeCost } from '../helpers/calculate-claude-cost.js';
import { buildClaudeModelInfo } from '../helpers/claude-model-info.js';
import { isScenarioDocument } from '../helpers/scenario-document.js';
import { buildJiraUserRoster } from '../prompts/meeting-analysis.prompt.js';
import { validateAnalysisBusinessRules } from '../validators/analysis-business.validator.js';
import { analyzeTranscriptWithClaude } from './claude-analysis.service.js';
import {
  attachAssigneeMatches,
  loadJiraUsersSafely,
} from './jira-owner-matching.service.js';
import { normalizeTranscript } from './transcript-normalization.service.js';

const EMPTY_ANALYSIS = Object.freeze({
  actions: [],
  decisions: [],
  risks: [],
  openQuestions: [],
});

/**
 * Normalize transcript, run the single analysis agent (input validation +
 * extraction in one call), then validate the extracted outcomes.
 *
 * Deterministic input checks (empty text, file type/size, character limit,
 * UTF-8) happen before this point and never reach the model.
 *
 * @param {{ transcript: string, source: 'text' | 'file' }} payload
 */
export const processTranscriptInput = async ({ transcript, source }) => {
  const canonicalTranscript = normalizeTranscript(transcript);
  const analysisModelId = env.CLAUDE_MODEL;
  const analysisEffort = env.CLAUDE_ANALYSIS_EFFORT;

  // Jira users let the model link a named owner to a real user (looked up later).
  // Never throws: without Jira the list is empty.
  const jiraRoster = buildJiraUserRoster(await loadJiraUsersSafely());

  let result;
  try {
    result = await analyzeTranscriptWithClaude(canonicalTranscript, {
      jiraRoster,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw createAppError(error.code, error.message, error.statusCode, {
        ...(error.details && typeof error.details === 'object'
          ? error.details
          : {}),
        modelInfo: buildClaudeModelInfo({
          analysisModelId,
          analysisEffort,
          analysisStatus: 'failed',
        }),
      });
    }

    throw error;
  }

  const { inputValidation: modelInputValidation, ...modelOutput } =
    result.analysis;
  // A coherent structured QA document (TS-n scenarios with Transcript /
  // Expected Output / Must Not Invent sections) is never rejected: it is
  // always "uncertain" (not a plain conversation) and analysis continues.
  const inputValidation = isScenarioDocument(canonicalTranscript)
    ? {
        status: 'uncertain',
        reason:
          'Structured test-scenario document: only the Transcript sections are used as evidence.',
      }
    : modelInputValidation;
  const modelInfo = buildClaudeModelInfo({
    analysisModelId: result.modelId,
    analysisEffort: result.effort,
    analysisStatus: 'completed',
  });

  // Invalid input never produces outcomes: whatever the model returned is
  // discarded and the request fails with the model's reason.
  if (inputValidation.status === 'invalid') {
    throw createAppError(
      ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION,
      ERROR_MESSAGES[ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION],
      undefined,
      {
        usage: result.usage,
        cost: toPublicClaudeCost(result.cost),
        inputValidation,
        analysis: EMPTY_ANALYSIS,
        modelInfo,
      },
    );
  }

  const validation = validateAnalysisBusinessRules(
    canonicalTranscript,
    modelOutput,
  );

  const analysisWithAssignees =
    validation.analysis && Array.isArray(validation.analysis.actions)
      ? {
          ...validation.analysis,
          actions: attachAssigneeMatches(validation.analysis.actions, jiraRoster),
        }
      : validation.analysis;

  return {
    success: true,
    data: {
      transcript: canonicalTranscript,
      source,
      characterCount: canonicalTranscript.length,
      inputValidation,
      analysis: analysisWithAssignees,
      validation: {
        isValid: validation.isValid,
        errors: validation.errors,
        warnings: validation.warnings,
      },
      usage: result.usage,
      cost: toPublicClaudeCost(result.cost),
      modelInfo,
    },
  };
};