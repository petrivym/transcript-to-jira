import { Box, Typography } from '@eleks-ui/components';

interface EvidenceBlockProps {
  /** Single quote (items); ignored when `quotes` is given. */
  quote?: string;
  /** Several distinct quotes, each on its own line (Acceptance Criteria). */
  quotes?: string[];
}

export const EvidenceBlock = ({ quote = '', quotes }: EvidenceBlockProps) => {
  const lines = quotes ?? [quote];

  return (
    <Box
      sx={{
        mt: 2,
        p: 1.5,
        bgcolor: 'action.hover',
        borderRadius: 1,
      }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', mb: 0.5 }}
      >
        Evidence
      </Typography>
      {lines.map((line, index) => (
        <Typography
          key={`${index}-${line}`}
          variant="body2"
          sx={{
            fontStyle: line ? 'italic' : 'normal',
            whiteSpace: 'pre-wrap',
          }}
        >
          {line || 'No supporting quote was returned.'}
        </Typography>
      ))}
    </Box>
  );
};
