import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier/flat';

export function nextWebConfig(appRules = {}) {
  return defineConfig([
    ...nextVitals,
    prettier,
    { rules: appRules },
    globalIgnores(['.next/**', 'node_modules/**', 'next-env.d.ts']),
  ]);
}
