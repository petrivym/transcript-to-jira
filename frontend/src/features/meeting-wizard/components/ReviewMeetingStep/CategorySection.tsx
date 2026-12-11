import { Box, Typography } from '@eleks-ui/components';
import type { ReactNode } from 'react';

interface CategorySectionProps {
  title: string;
  count: number;
  emptyMessage: string;
  children: ReactNode;
}

export const CategorySection = ({
  title,
  count,
  emptyMessage,
  children,
}: CategorySectionProps) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Typography variant="h6" component="h3">
      {title} ({count})
    </Typography>
    {count === 0 ? (
      <Typography variant="body2" color="text.secondary">
        {emptyMessage}
      </Typography>
    ) : (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {children}
      </Box>
    )}
  </Box>
);
