import { useContext } from 'react';
import { AppToastContext } from '../toast/AppToastContext';

export const useAppToast = () => {
  const ctx = useContext(AppToastContext);
  if (!ctx) {
    throw new Error('useAppToast must be used within AppToastProvider');
  }
  return ctx;
};
