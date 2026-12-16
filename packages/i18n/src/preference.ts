import { languages, preferenceKeys, resolveLanguage } from './index';
import type { VtLanguage } from './index';

export interface LanguageStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}
export interface LanguageSnapshot {
  readonly language: VtLanguage;
  readonly hydrated: boolean;
  readonly saveError: boolean;
}
const initial: LanguageSnapshot = Object.freeze({
  language: 'en',
  hydrated: false,
  saveError: false,
});

/** Presentation state only. No actor, business, network, draft or queue adapter. */
export function createLanguagePreference(
  storage: LanguageStorage,
  key: string = preferenceKeys.web,
) {
  let snapshot = initial;
  let hydration: Promise<void> | undefined;
  let revision = 0;
  let writes = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (patch: Partial<LanguageSnapshot>) => {
    const next = { ...snapshot, ...patch };
    if (
      next.language === snapshot.language &&
      next.hydrated === snapshot.hydrated &&
      next.saveError === snapshot.saveError
    )
      return;
    snapshot = Object.freeze(next);
    for (const listener of listeners) listener();
  };
  return {
    getSnapshot: () => snapshot,
    // SSR has no request-specific global preference or access to browser storage.
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hydrate(): Promise<void> {
      if (snapshot.hydrated) return Promise.resolve();
      if (revision > 0) {
        publish({ hydrated: true });
        return Promise.resolve();
      }
      if (!hydration) {
        const started = revision;
        hydration = Promise.resolve()
          .then(() => storage.getItem(key))
          .then((value) => {
            if (started === revision)
              publish({ language: resolveLanguage(value) });
          })
          .catch(() => {
            /* A failed preference read leaves presentation usable in English. */
          })
          .finally(() => publish({ hydrated: true }));
      }
      return hydration;
    },
    setLanguage(language: VtLanguage): Promise<void> {
      if (!languages.includes(language))
        return Promise.reject(new RangeError('Unsupported VT language'));
      const current = ++revision;
      publish({ language, saveError: false });
      writes = writes
        .then(() => storage.setItem(key, language))
        .catch(() => {
          if (current === revision) publish({ saveError: true });
        });
      return writes;
    },
  };
}
export type LanguagePreference = ReturnType<typeof createLanguagePreference>;
