import { Box, Paper, Typography } from '@eleks-ui/components';
import type {
  ClaudeCostEstimate,
  ClaudeUsageStats,
} from '../../../../shared/api';
import {
  formatEstimatedCost,
  formatTokenCount,
} from '../../helpers/formatAnalysisStats';

interface AnalysisUsageStatsProps {
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
}

export const AnalysisUsageStats = ({
  usage,
  cost,
}: AnalysisUsageStatsProps) => {
  const rows = [
    {
      label: 'Input Tokens',
      value: formatTokenCount(usage.inputTokens),
    },
    {
      label: 'Output Tokens',
      value: formatTokenCount(usage.outputTokens),
    },
    {
      label: 'Total Tokens',
      value: formatTokenCount(usage.totalTokens),
    },
    {
      label: 'Estimated Cost',
      value: formatEstimatedCost(cost.amount, cost.currency),
    },
  ];

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
        AI Analysis Usage
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          columnGap: 3,
          rowGap: 1,
        }}
      >
        {rows.map((row) => (
          <Box key={row.label} sx={{ display: 'contents' }}>
            <Typography variant="body2" color="text.secondary">
              {row.label}
            </Typography>
            <Typography variant="body2" sx={{ textAlign: 'right' }}>
              {row.value}
            </Typography>
          </Box>
        ))}
      </Box>
      {cost.isEstimated && cost.amount != null && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 1.5 }}
        >
          Estimated API cost based on configured model pricing.
        </Typography>
      )}
    </Paper>
  );
};
