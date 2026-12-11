import { Box, Paper, Typography } from '@eleks-ui/components';
import type {
  ClaudeCostEstimate,
  ClaudeUsageStats,
} from '../../../../shared/api';
import {
  buildAnalysisUsageRows,
  getEstimatedCostCaption,
} from '../../helpers/formatAnalysisStats';

interface AnalysisUsageStatsProps {
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
}

export const AnalysisUsageStats = ({
  usage,
  cost,
}: AnalysisUsageStatsProps) => {
  const rows = buildAnalysisUsageRows(usage, cost);
  const caption = getEstimatedCostCaption(cost);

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
      {caption && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 1.5 }}
        >
          {caption}
        </Typography>
      )}
    </Paper>
  );
};
