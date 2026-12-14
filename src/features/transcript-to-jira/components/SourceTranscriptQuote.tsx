import { Box, Typography } from '@eleks-ui/components'

export interface SourceTranscriptQuoteProps {
  readonly quote: string
}

export function SourceTranscriptQuote({ quote }: SourceTranscriptQuoteProps) {
  return (
    <Box
      sx={{
        p: 1.5,
        bgcolor: 'action.hover',
        borderRadius: 1,
        borderLeft: 3,
        borderColor: 'primary.main',
      }}
    >
      <Typography variant="caption" color="text.secondary" component="p">
        Source Transcript Quote: &ldquo;{quote}&rdquo;
      </Typography>
    </Box>
  )
}
