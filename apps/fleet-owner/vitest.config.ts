import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: [
      {
        find: '@/lib/navigation',
        replacement: path.resolve(
          import.meta.dirname,
          'src/tests/router-compat.tsx',
        ),
      },
      {
        find: /^@\//,
        replacement: `${path.resolve(import.meta.dirname, 'src')}/`,
      },
    ],
  },
  test: {
    env: { NEXT_PUBLIC_VT_API_BASE_URL: 'http://localhost:4000' },
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
    css: true,
    testTimeout: 15000,
  },
});
