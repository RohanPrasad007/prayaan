import { assertIsolatedAdminFixture } from '../isolated-admin-fixture.js';
import { installTestFetch } from './loopback-fetch.js';
import { inject, vi } from 'vitest';
import { config } from '../config.js';

vi.mock('../storage.js', async (original) => {
  const { inject } = await import('vitest');
  if (inject('liveStorage')) return original();
  const { memoryStorage, installMemoryStorageFetch } =
    await import('./memory-storage.js');
  installMemoryStorageFetch();
  const { config } = await import('../config.js');
  return { storage: (bucket = config.STORAGE_BUCKET) => memoryStorage(bucket) };
});

// Runs before test modules can create privileged fixtures or connect to SQL.
assertIsolatedAdminFixture();
if (inject('liveStorage')) {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY)
    throw Error(
      'Explicit live-storage checks require an authorized private Storage test service.',
    );
  const target = new URL(config.SUPABASE_URL);
  if (target.protocol !== 'https:')
    throw Error('Live Storage test origin must use HTTPS.');
  installTestFetch(target.origin);
}

declare module 'vitest' {
  export interface ProvidedContext {
    liveStorage: boolean;
  }
}
