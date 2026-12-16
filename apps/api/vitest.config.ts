import { defineConfig } from 'vitest/config';

// New SQL suites use *-db.test.ts. Retain explicit classification for older
// integration names instead of an ever-growing list of allowed unit files.
const integration = [
  'src/**/*-db.test.ts',
  ...[
    'analytics-outbox',
    'database-rls',
    'email-auth',
    'market-mapping',
    'market-refresh',
    'app-scoped-session-http',
  ].map((name) => `src/${name}.test.ts`),
];
export default defineConfig({
  test: {
    maxWorkers: 1,
    fileParallelism: false,
    projects: [
      {
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          exclude: integration,
          testTimeout: 15000,
          env: {
            NODE_ENV: 'test',
            BETTER_AUTH_SECRET: 'unit-only-'.repeat(4),
            BETTER_AUTH_URL: 'http://127.0.0.1:4000',
            WEB_ORIGIN: 'http://127.0.0.1:3000',
            DRIVER_ACTIVATION_PEPPER: 'unit-only-'.repeat(4),
            DATABASE_URL:
              'postgresql://postgres:unit-only@127.0.0.1:1/vt_unit_test',
            RUNTIME_DATABASE_URL:
              'postgresql://prayaan_api:unit-only@127.0.0.1:1/vt_unit_test',
            SMTP_HOST: 'smtp.example.test',
            SMTP_USER: 'unit@example.test',
            SMTP_PASSWORD: 'unit-only',
            SMTP_FROM: 'unit@example.test',
          },
          setupFiles: ['src/testing/loopback-fetch.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          env: { VT_TEST_INSTALLED_MIGRATIONS: '1' },
          provide: { liveStorage: false },
          include: integration,
          exclude: [
            'src/platform-workspace-db.test.ts',
            'src/judge-demo-http-db.test.ts',
          ],
          testTimeout: 30000,
          setupFiles: ['src/testing/isolated-integration.ts'],
        },
      },
      {
        test: {
          name: 'judge-demo',
          include: ['src/judge-demo-http-db.test.ts'],
          setupFiles: ['src/testing/isolated-integration.ts'],
          testTimeout: 30000,
          provide: { liveStorage: false },
        },
      },
      {
        test: {
          name: 'live-storage',
          include: [
            'src/direct-bank-http-db.test.ts',
            'src/manual-document-http-db.test.ts',
            'src/entity-verification-http-db.test.ts',
            'src/listing-image-lifecycle-db.test.ts',
          ],
          provide: { liveStorage: true },
          setupFiles: ['src/testing/isolated-integration.ts'],
          testTimeout: 60000,
        },
      },
      {
        test: {
          name: 'connected-smoke',
          include: ['src/platform-workspace-db.test.ts'],
          testTimeout: 30000,
          setupFiles: ['src/testing/canonical-smoke.ts'],
        },
      },
    ],
  },
});
