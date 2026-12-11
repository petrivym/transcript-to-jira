import { Box, Paper, Typography } from '@eleks-ui/components';
import type { ClaudeModelInfo } from '../../../../shared/api';
import { buildModelInfoRows } from '../../helpers/formatModelInfo';

interface AnalysisModelInfoProps {
  modelInfo: ClaudeModelInfo;
}

export const AnalysisModelInfo = ({ modelInfo }: AnalysisModelInfoProps) => {
  const rows = buildModelInfoRows(modelInfo);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
        AI Models
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1.2fr 1.4fr 0.8fr 0.9fr',
          columnGap: 2,
          rowGap: 1,
        }}
      >
        <Typography variant="caption" color="text.secondary">
          Stage
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Model
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Effort
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Status
        </Typography>
        {rows.map((row) => (
          <Box key={row.stage} sx={{ display: 'contents' }}>
            <Typography variant="body2">{row.stage}</Typography>
            <Typography variant="body2" title={row.modelId}>
              {row.model}
            </Typography>
            <Typography variant="body2">{row.effort}</Typography>
            <Typography variant="body2">{row.status}</Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  );
};
