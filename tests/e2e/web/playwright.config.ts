import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3100';
const vendorURL = 'http://127.0.0.1:3200';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command:
        'npm run build --workspace=@vt/fleet-owner && npm run start --workspace=@vt/fleet-owner -- --hostname 127.0.0.1 --port 3100',
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_VT_API_BASE_URL: 'http://127.0.0.1:4100',
        NEXT_PUBLIC_API_BASE_URL: 'http://127.0.0.1:4100',
      },
    },
    {
      command:
        'npm run build --workspace=@vt/vendor-web && npm run start --workspace=@vt/vendor-web -- --hostname 127.0.0.1 --port 3200',
      url: vendorURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_VT_API_BASE_URL: 'http://127.0.0.1:4100',
      },
    },
  ],
});
