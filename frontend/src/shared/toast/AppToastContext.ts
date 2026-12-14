import { createContext } from 'react';

export interface AppToastContextValue {
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
}

export const AppToastContext = createContext<AppToastContextValue | null>(null);
