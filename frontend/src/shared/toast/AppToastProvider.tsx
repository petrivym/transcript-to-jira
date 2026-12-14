import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Alert, Snackbar } from '@eleks-ui/components';
import { AppToastContext } from './AppToastContext';

const AUTO_HIDE_MS = 6000;

type ToastSeverity = 'error' | 'success';

export const AppToastProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<ToastSeverity>('error');

  const showToast = useCallback(
    (nextMessage: string, nextSeverity: ToastSeverity) => {
      setMessage(nextMessage);
      setSeverity(nextSeverity);
      setOpen(true);
    },
    [],
  );

  const showError = useCallback(
    (nextMessage: string) => {
      showToast(nextMessage, 'error');
    },
    [showToast],
  );

  const showSuccess = useCallback(
    (nextMessage: string) => {
      showToast(nextMessage, 'success');
    },
    [showToast],
  );

  const handleClose = (
    _event?: React.SyntheticEvent | Event,
    reason?: string,
  ) => {
    if (reason === 'clickaway') {
      return;
    }
    setOpen(false);
  };

  const value = useMemo(
    () => ({ showError, showSuccess }),
    [showError, showSuccess],
  );

  return (
    <AppToastContext.Provider value={value}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={AUTO_HIDE_MS}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={severity} variant="filled" onClose={handleClose}>
          {message}
        </Alert>
      </Snackbar>
    </AppToastContext.Provider>
  );
};
