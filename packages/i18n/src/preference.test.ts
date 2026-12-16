import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLanguagePreference } from './preference.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test('does not read/write storage on construction or SSR snapshot access', () => {
  const store = createLanguagePreference({
    getItem: async () => {
      throw new Error('unexpected read');
    },
    setItem: async () => {
      throw new Error('unexpected write');
    },
  });
  assert.deepEqual(store.getSnapshot(), {
    language: 'en',
    hydrated: false,
    saveError: false,
  });
  assert.equal(store.getSnapshot(), store.getSnapshot());
  assert.equal(store.getServerSnapshot(), store.getSnapshot());
  assert.ok(Object.isFrozen(store.getSnapshot()));
});

test('coalesces hydration and never writes back during a read', async () => {
  const read = deferred<string | null>();
  const calls: string[] = [];
  const store = createLanguagePreference({
    getItem: async (key) => {
      calls.push(key);
      return read.promise;
    },
    setItem: async () => assert.fail('hydration wrote to storage'),
  });
  const first = store.hydrate(),
    second = store.hydrate();
  assert.equal(first, second);
  await Promise.resolve();
  assert.deepEqual(calls, ['vt_language']);
  read.resolve('kn-IN');
  await first;
  assert.deepEqual(store.getSnapshot(), {
    language: 'kn',
    hydrated: true,
    saveError: false,
  });
  await store.hydrate();
  assert.equal(calls.length, 1);
  assert.equal(store.getServerSnapshot().language, 'en');
});

test('slow hydration cannot overwrite a newer explicit selection', async () => {
  const read = deferred<string | null>();
  const values: string[] = [];
  const store = createLanguagePreference({
    getItem: () => read.promise,
    setItem: async (_, value) => {
      values.push(value);
    },
  });
  const pending = store.hydrate();
  await store.setLanguage('kn');
  read.resolve('hi');
  await pending;
  assert.equal(store.getSnapshot().language, 'kn');
  assert.deepEqual(values, ['kn']);
});

test('selection before hydration also takes precedence over saved values', async () => {
  const store = createLanguagePreference({
    getItem: async () => 'hi',
    setItem: async () => {},
  });
  await store.setLanguage('kn');
  await store.hydrate();
  assert.equal(store.getSnapshot().language, 'kn');
});

test('ordered writes persist the newest language while rendering it immediately', async () => {
  const first = deferred<void>();
  const persisted: string[] = [];
  const store = createLanguagePreference({
    getItem: async () => null,
    setItem: async (_, language) => {
      if (language === 'hi') await first.promise;
      persisted.push(language);
    },
  });
  const a = store.setLanguage('hi'),
    b = store.setLanguage('kn'),
    c = store.setLanguage('en');
  assert.equal(store.getSnapshot().language, 'en');
  await Promise.resolve();
  assert.deepEqual(persisted, []);
  first.resolve();
  await Promise.all([a, b, c]);
  assert.deepEqual(persisted, ['hi', 'kn', 'en']);
});

test('stale failed write does not replace a newer success with an error', async () => {
  const first = deferred<void>();
  const store = createLanguagePreference({
    getItem: async () => null,
    setItem: async (_, language) => {
      if (language === 'hi') await first.promise;
    },
  });
  const a = store.setLanguage('hi'),
    b = store.setLanguage('kn');
  first.reject(new Error('denied'));
  await Promise.all([a, b]);
  assert.deepEqual(store.getSnapshot(), {
    language: 'kn',
    hydrated: false,
    saveError: false,
  });
});

test('latest failed write stays visible and selecting the same language retries persistence', async () => {
  let blocked = true,
    writes = 0;
  const store = createLanguagePreference({
    getItem: async () => null,
    setItem: async () => {
      writes++;
      if (blocked) throw new Error('denied');
    },
  });
  await store.setLanguage('kn');
  assert.equal(store.getSnapshot().language, 'kn');
  assert.equal(store.getSnapshot().saveError, true);
  blocked = false;
  await store.setLanguage('kn');
  assert.equal(writes, 2);
  assert.equal(store.getSnapshot().saveError, false);
});

test('invalid/unreadable preferences fall back to English without persistent mutation', async () => {
  for (const value of [null, 'garbage', 'de-DE']) {
    const store = createLanguagePreference({
      getItem: async () => value,
      setItem: async () => assert.fail('unexpected write'),
    });
    await store.hydrate();
    assert.deepEqual(store.getSnapshot(), {
      language: 'en',
      hydrated: true,
      saveError: false,
    });
  }
  const broken = createLanguagePreference({
    getItem: () => {
      throw new Error('browser storage unavailable');
    },
    setItem: async () => {},
  });
  await broken.hydrate();
  assert.equal(broken.getSnapshot().hydrated, true);
});

test('separate stores retain separate snapshots, keys and subscriptions', async () => {
  const writes: [string, string][] = [];
  const storage = {
    getItem: async () => null,
    setItem: async (key: string, value: string) => {
      writes.push([key, value]);
    },
  };
  const web = createLanguagePreference(storage),
    driver = createLanguagePreference(storage, 'vt_driver_language');
  let changes = 0;
  const unsubscribe = web.subscribe(() => {
    changes++;
  });
  await web.setLanguage('hi');
  assert.equal(driver.getSnapshot().language, 'en');
  unsubscribe();
  await web.setLanguage('kn');
  assert.equal(changes, 1);
  await driver.setLanguage('kn');
  assert.deepEqual(writes, [
    ['vt_language', 'hi'],
    ['vt_language', 'kn'],
    ['vt_driver_language', 'kn'],
  ]);
});

test('invalid runtime selections cannot write arbitrary data or change language', async () => {
  const store = createLanguagePreference({
    getItem: async () => null,
    setItem: async () => assert.fail('unexpected write'),
  });
  // @ts-expect-error exercise an untyped caller at the runtime boundary
  const invalid = store.setLanguage('arbitrary');
  await assert.rejects(invalid, /Unsupported VT language/);
  assert.equal(store.getSnapshot().language, 'en');
});
