import type {
  ClaudeModelInfo,
  ClaudeStageModelInfo,
  ClaudeStageStatus,
} from '../../../shared/api';

const MODEL_LABELS: Record<string, string> = {
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
};

const EFFORT_LABELS: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Extra high',
  max: 'Max',
};

const STATUS_LABELS: Record<ClaudeStageStatus, string> = {
  completed: 'Completed',
  failed: 'Failed',
  not_started: 'Not started',
};

export const formatModelLabel = (modelId: string): string =>
  MODEL_LABELS[modelId] ?? modelId;

export const formatEffortLabel = (
  effort: string | null | undefined,
): string => {
  if (effort == null || effort === '') {
    return 'Default';
  }
  return EFFORT_LABELS[effort] ?? effort;
};

export const formatStageStatusLabel = (status: ClaudeStageStatus): string =>
  STATUS_LABELS[status] ?? status;

export const formatStageModelLine = (stage: ClaudeStageModelInfo): string => {
  const model = formatModelLabel(stage.modelId);
  const status = formatStageStatusLabel(stage.status);
  const effort =
    stage.effort != null && stage.effort !== ''
      ? ` · Effort ${formatEffortLabel(stage.effort)}`
      : '';
  return `${model} — ${status}${effort}`;
};

export type ModelInfoTableRow = {
  stage: string;
  model: string;
  modelId: string;
  effort: string;
  status: string;
};

export const buildModelInfoRows = (
  modelInfo: ClaudeModelInfo,
): ModelInfoTableRow[] => [
  {
    stage: 'Transcript validation',
    model: formatModelLabel(modelInfo.preValidation.modelId),
    modelId: modelInfo.preValidation.modelId,
    effort: formatEffortLabel(modelInfo.preValidation.effort),
    status: formatStageStatusLabel(modelInfo.preValidation.status),
  },
  {
    stage: 'Meeting analysis',
    model: formatModelLabel(modelInfo.analysis.modelId),
    modelId: modelInfo.analysis.modelId,
    effort: formatEffortLabel(modelInfo.analysis.effort),
    status: formatStageStatusLabel(modelInfo.analysis.status),
  },
];
