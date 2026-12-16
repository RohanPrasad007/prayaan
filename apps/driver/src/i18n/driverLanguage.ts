import AsyncStorage from '@/src/storage/compatible-storage';
import { create } from 'zustand';

export type DriverLanguage = 'en' | 'hi' | 'kn';
const key = 'vt_driver_language';
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;
interface LanguageState {
  language: DriverLanguage;
  hydrated: boolean;
  saveError: boolean;
  hydrate: () => Promise<void>;
  setLanguage: (language: DriverLanguage) => Promise<void>;
}

export function createDriverLanguageStore(storage: Storage) {
  let hydration: Promise<void> | undefined;
  let revision = 0;
  let writes = Promise.resolve();
  return create<LanguageState>((set, get) => ({
    language: 'en',
    hydrated: false,
    saveError: false,
    hydrate: () => {
      if (get().hydrated) return Promise.resolve();
      if (revision > 0) {
        set({ hydrated: true });
        return Promise.resolve();
      }
      if (!hydration) {
        const started = revision;
        hydration = storage
          .getItem(key)
          .then((value) => {
            if (
              started === revision &&
              (value === 'en' || value === 'hi' || value === 'kn')
            )
              set({ language: value });
          })
          .catch(() => {
            /* The device remains usable with English. */
          })
          .finally(() => set({ hydrated: true }));
      }
      return hydration;
    },
    setLanguage: (language) => {
      const current = ++revision;
      set({ language, saveError: false });
      writes = writes
        .then(() => storage.setItem(key, language))
        .catch(() => {
          if (revision === current) set({ saveError: true });
        });
      return writes;
    },
  }));
}
export const useDriverLanguage = createDriverLanguageStore(AsyncStorage);
