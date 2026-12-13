import { config as loadEnv } from 'dotenv';
loadEnv({ path: 'apps/admin-web/.env.local', quiet: true });
import { defineConfig, devices } from '@playwright/test';
const baseURL = 'http://127.0.0.1:3300';
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command:
      'npm run build --workspace=@vt/admin-web && npm run start --workspace=@vt/admin-web -- --hostname 127.0.0.1 --port 3300',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
