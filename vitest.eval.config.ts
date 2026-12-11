import 'dotenv/config'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['server/agents/__evals__/**/*.eval.test.ts'],
    testTimeout: 60000,
  },
})
