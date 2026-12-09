import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const dirname =
  import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: './',
  plugins: [react()],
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
    },
  },
});
