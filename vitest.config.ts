import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
    include: ['tests/**/*.{test,spec}.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'domain/**/*.ts',
        'application/**/*.ts',
        'infrastructure/repositories/**/*.ts',
        'infrastructure/database/migrations/**/*.ts',
      ],
      exclude: ['**/*.d.ts'],
    },
    // Isolate each test file to prevent shared state
    isolate: true,
  },
  resolve: {
    alias: {
      '~': resolve(__dirname, '.'),
    },
  },
})
