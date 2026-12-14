import { Box, Typography } from '@eleks-ui/components';

interface WizardPlaceholderProps {
  title: string;
  description?: string;
}

export const WizardPlaceholder = ({
  title,
  description,
}: WizardPlaceholderProps) => (
  <Box
    sx={{
      py: 6,
      px: 2,
      textAlign: 'center',
      border: '1px dashed',
      borderColor: 'divider',
      borderRadius: 1,
    }}
  >
    <Typography variant="h6" sx={{ mb: 1 }}>
      {title}
    </Typography>
    <Typography variant="body1" color="text.secondary">
      {description ?? 'Coming soon'}
    </Typography>
  </Box>
);
