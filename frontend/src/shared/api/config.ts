import { DEFAULT_API_BASE_URL } from '../constants/api';

export const getApiBaseUrl = (): string => {
  const configured = import.meta.env.VITE_API_BASE_URL;

  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.replace(/\/$/, '');
  }

  return DEFAULT_API_BASE_URL;
};
