import { type ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { EleksUIThemeProvider } from '@eleks-ui/theme';
import { AppToastProvider } from '../shared/toast';

export const renderWithProviders = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) =>
  render(ui, {
    wrapper: ({ children }) => (
      <EleksUIThemeProvider>
        <AppToastProvider>{children}</AppToastProvider>
      </EleksUIThemeProvider>
    ),
    ...options,
  });
