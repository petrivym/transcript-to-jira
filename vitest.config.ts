import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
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
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: [
      'src/**/__tests__/**/*.test.{ts,tsx}',
      'server/**/__tests__/**/*.test.ts',
    ],
    exclude: ['node_modules', 'dist', 'e2e'],
  },
})
