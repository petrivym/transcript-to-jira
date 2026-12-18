import { Box, Typography } from '@eleks-ui/components';

interface EvidenceBlockProps {
  quote: string;
}

export const EvidenceBlock = ({ quote }: EvidenceBlockProps) => (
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
    <Typography
      variant="body2"
      sx={{
        fontStyle: quote ? 'italic' : 'normal',
        whiteSpace: 'pre-wrap',
      }}
    >
      {quote || 'No supporting quote was returned.'}
    </Typography>
  </Box>
);
