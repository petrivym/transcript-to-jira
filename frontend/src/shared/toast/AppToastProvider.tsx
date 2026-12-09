import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Alert, Snackbar } from '@eleks-ui/components';
import { AppToastContext } from './AppToastContext';

const AUTO_HIDE_MS = 6000;

export const AppToastProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');

  const showError = useCallback((nextMessage: string) => {
    setMessage(nextMessage);
    setOpen(true);
  }, []);

  const handleClose = (
    _event?: React.SyntheticEvent | Event,
    reason?: string,
  ) => {
    if (reason === 'clickaway') {
      return;
    }
    setOpen(false);
  };

  const value = useMemo(() => ({ showError }), [showError]);

  return (
    <AppToastContext.Provider value={value}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={AUTO_HIDE_MS}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" variant="filled" onClose={handleClose}>
          {message}
        </Alert>
      </Snackbar>
    </AppToastContext.Provider>
  );
};
