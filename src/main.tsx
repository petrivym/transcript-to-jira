import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EleksUIThemeProvider } from '@eleks-ui/theme';
import { App } from './App';
import { AppToastProvider } from './shared/toast';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EleksUIThemeProvider>
      <AppToastProvider>
        <App />
      </AppToastProvider>
    </EleksUIThemeProvider>
  </StrictMode>,
);
