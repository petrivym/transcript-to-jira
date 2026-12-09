import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vitest/config';

const dirname =
  import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Root Vite is v8; Vitest 3 types plugins against its nested Vite 7.
  plugins: [react()] as UserConfig['plugins'],
  resolve: {
    alias: {
      '@eleks-ui/components': path.resolve(
        dirname,
        './src/components/eleks-ui/components',
      ),
      '@eleks-ui/theme': path.resolve(
        dirname,
        './src/components/eleks-ui/theme',
      ),
      // DataGrid CSS is unused by Meeting Wizard tests but pulled via barrel export.
      '@mui/x-data-grid/esm/index.css': path.resolve(
        dirname,
        './src/test/empty-module.js',
      ),
      '@mui/x-data-grid/index.css': path.resolve(
        dirname,
        './src/test/empty-module.js',
      ),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    css: true,
    server: {
      deps: {
        inline: [/@mui\/x-data-grid/, /@mui\/material/, /@emotion\//],
      },
    },
  },
});
