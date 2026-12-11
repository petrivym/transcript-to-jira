import { Alert, Box, Typography } from '@eleks-ui/components';
import type { ApiError } from '../../../../shared/api';
import {
  formatEstimatedCost,
  formatTokenCount,
} from '../../helpers/formatAnalysisStats';
import { formatStageModelLine } from '../../helpers/formatModelInfo';

interface AnalyzeErrorAlertProps {
  error: ApiError;
  onClose?: () => void;
}

export const AnalyzeErrorAlert = ({
  error,
  onClose,
}: AnalyzeErrorAlertProps) => {
  const modelInfo = error.modelInfo;

  return (
    <Alert severity="error" sx={{ mb: 2 }} onClose={onClose}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {error.message}
      </Typography>

      {(error.hasAiUsage || error.preValidation || modelInfo) && (
        <Box sx={{ mt: 1.5 }}>
          {error.preValidation && (
            <Typography variant="body2" color="text.secondary">
              Pre-validation result: {error.preValidation.status}
              {error.preValidation.reason
                ? ` — ${error.preValidation.reason}`
                : ''}
            </Typography>
          )}
          {modelInfo && (
            <>
              <Typography variant="body2" color="text.secondary">
                Transcript validation:{' '}
                {formatStageModelLine(modelInfo.preValidation)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Meeting analysis: {formatStageModelLine(modelInfo.analysis)}
              </Typography>
            </>
          )}
          {error.usage && (
            <Typography variant="body2" color="text.secondary">
              Tokens: {formatTokenCount(error.usage.inputTokens)} in /{' '}
              {formatTokenCount(error.usage.outputTokens)} out /{' '}
              {formatTokenCount(error.usage.totalTokens)} total
            </Typography>
          )}
          {error.cost && (
            <Typography variant="body2" color="text.secondary">
              Estimated cost:{' '}
              {formatEstimatedCost(error.cost.amount, error.cost.currency)}
              {error.cost.amount == null
                ? ' (unavailable for completed calls)'
                : ' (completed calls only)'}
            </Typography>
          )}
        </Box>
      )}
    </Alert>
  );
};
