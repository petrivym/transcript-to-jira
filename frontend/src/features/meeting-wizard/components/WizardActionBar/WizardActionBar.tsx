import type { ReactNode } from 'react';
import { Box, Container } from '@eleks-ui/components';

/**
 * Wizard navigation bar pinned to the bottom of the browser viewport. The page
 * content scrolls independently; the wizard container reserves bottom padding
 * (see `WIZARD_ACTION_BAR_CLEARANCE`) so the last items are never hidden.
 * The solid background stops content showing through while scrolling.
 */

export type WizardActionBarProps = {
  children: ReactNode;
};

export const WizardActionBar = ({ children }: WizardActionBarProps) => (
  <Box
    sx={{
      position: 'fixed',
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: (theme) => theme.zIndex.appBar,
      py: 2,
      bgcolor: 'background.paper',
      borderTop: 1,
      borderColor: 'divider',
    }}
  >
    <Container maxWidth="md">{children}</Container>
  </Box>
);
