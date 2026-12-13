import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results',
  use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } },
});
