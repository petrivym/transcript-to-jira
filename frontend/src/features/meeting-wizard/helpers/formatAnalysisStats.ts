import type {
  ClaudeCostEstimate,
  ClaudeCostStatus,
  ClaudeUsageStats,
} from '../../../shared/api';

export const formatTokenCount = (value: number): string =>
  new Intl.NumberFormat('en-US').format(value);

export const formatEstimatedCost = (
  amount: number | null,
  currency: string,
): string => {
  if (amount == null || !Number.isFinite(amount)) {
    return 'Cost unavailable';
  }

  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 6,
    maximumFractionDigits: 6,
  }).format(amount);

  return formatted;
};

export const resolveClaudeCostStatus = (
  cost: Pick<ClaudeCostEstimate, 'amount' | 'status'>,
): ClaudeCostStatus =>
  cost.status ?? (cost.amount == null ? 'incomplete' : 'complete');

export type AnalysisUsageStatRow = {
  label: string;
  value: string;
};

export const buildAnalysisUsageRows = (
  usage: ClaudeUsageStats,
  cost: ClaudeCostEstimate,
): AnalysisUsageStatRow[] => {
  const thinkingTokens = usage.thinkingTokens ?? 0;
  const hasCacheActivity =
    usage.cacheReadInputTokens > 0 || usage.cacheCreationInputTokens > 0;

  return [
    {
      label: 'Input Tokens',
      value: formatTokenCount(usage.inputTokens),
    },
    {
      label: 'Output Tokens',
      value: formatTokenCount(usage.outputTokens),
    },
    ...(thinkingTokens > 0
      ? [
          {
            label: 'Thinking Tokens (of output)',
            value: formatTokenCount(thinkingTokens),
          },
        ]
      : []),
    ...(hasCacheActivity
      ? [
          {
            label: 'Cache Read Tokens',
            value: formatTokenCount(usage.cacheReadInputTokens),
          },
          {
            label: 'Cache Creation Tokens',
            value: formatTokenCount(usage.cacheCreationInputTokens),
          },
        ]
      : []),
    {
      label: 'Total Tokens',
      value: formatTokenCount(usage.totalTokens),
    },
    {
      label: 'Estimated Cost',
      value: formatEstimatedCost(cost.amount, cost.currency),
    },
  ];
};

export const getEstimatedCostCaption = (
  cost: ClaudeCostEstimate,
): string | null => {
  if (cost.amount == null) {
    return resolveClaudeCostStatus(cost) === 'unavailable'
      ? 'Estimated cost unavailable: unknown or unpriced model ID.'
      : 'Estimated cost incomplete: usage or cache pricing details were missing.';
  }

  if (cost.isEstimated) {
    return 'Estimated API cost from Anthropic usage (pre-validation + analysis when both ran), using model-specific pricing. Not an invoice.';
  }

  return null;
};
