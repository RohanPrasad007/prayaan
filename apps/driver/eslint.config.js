// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // These adapters synchronously probe optional native modules inside guarded
    // paths. Eager ESM imports would remove their unavailable-module recovery.
    // Jest factories/setup likewise require bindings at mock-initialization time.
    files: [
      '**/*.test.ts',
      '**/*.test.tsx',
      'jest.setup.ts',
      'src/repositories/local/SqliteSyncRepository.ts',
      'src/services/locationService.ts',
      'src/services/permissionService.ts',
      'src/services/pushNotificationService.ts',
    ],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]);
