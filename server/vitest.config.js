import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60000,
    hookTimeout: 120000,
    fileParallelism: false, // test files share one in-memory DB setup pattern; run them one at a time
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-long-enough-1234567890',
      BCRYPT_ROUNDS: '4', // fast hashing in tests only
      LOGIN_RATE_LIMIT: '5',
      GEMINI_API_KEY: '',
    },
  },
});
