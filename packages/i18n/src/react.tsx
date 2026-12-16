'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import type { FlatNamespace } from 'i18next';
import type { AppMessageResources } from './index';
import { createTextI18n, indianLocales, getTranslator } from './index';
import {
  createLanguagePreference,
  type LanguageStorage,
  type LanguagePreference,
} from './preference';

const Context = createContext<LanguagePreference | null>(null);
const detachedSnapshot = Object.freeze({
  language: 'en' as const,
  hydrated: false,
  saveError: false,
});
const detachedLanguage = {
  subscribe: (_listener: () => void) => () => {},
  getSnapshot: () => detachedSnapshot,
  getServerSnapshot: () => detachedSnapshot,
};

/** Shared presentational widgets outside an app tree keep deterministic English.
 * Production app providers own persistence; this hook never creates a second store.
 */
export function useOptionalVtLanguage() {
  const preference = useContext(Context) ?? detachedLanguage;
  return useSyncExternalStore(
    preference.subscribe,
    preference.getSnapshot,
    preference.getServerSnapshot,
  );
}

/** Pending event callbacks read the current public preference without rebinding identity. */
export function useVtLanguageReader() {
  return (useContext(Context) ?? detachedLanguage).getSnapshot;
}

export function useWorkflowCounts() {
  const { language } = useOptionalVtLanguage();
  const t = getTranslator(language);
  return (
    unit:
      | 'suppliers'
      | 'items'
      | 'events'
      | 'incidents'
      | 'submittedQuotes'
      | 'quotes'
      | 'records'
      | 'notices'
      | 'lots',
    count: number,
  ) => t(`counts.${unit}`, { count });
}
const browserStorage: LanguageStorage = {
  async getItem(key) {
    return window.localStorage.getItem(key);
  },
  async setItem(key, value) {
    window.localStorage.setItem(key, value);
  },
};

/** Each mounted tree/request owns its engine and preference; no global React instance. */
export function VtLanguageProvider({
  children,
  storage = browserStorage,
  resources,
}: {
  children: ReactNode;
  storage?: LanguageStorage;
  resources?: AppMessageResources;
}) {
  const [preference] = useState(() => createLanguagePreference(storage));
  const [instance] = useState(() => createTextI18n('en', resources));
  useEffect(() => {
    void preference.hydrate();
  }, [preference]);
  return (
    <Context.Provider value={preference}>
      <I18nextProvider i18n={instance} defaultNS="vtCommon">
        {children}
      </I18nextProvider>
    </Context.Provider>
  );
}

export function useVtLanguage() {
  const preference = useContext(Context);
  if (!preference) throw new Error('VtLanguageProvider is required');
  const snapshot = useSyncExternalStore(
    preference.subscribe,
    preference.getSnapshot,
    preference.getServerSnapshot,
  );
  return { ...snapshot, setLanguage: preference.setLanguage };
}

export function useVtMessages() {
  return useVtNamespace('vtCommon');
}

export function useVtNamespace<N extends FlatNamespace>(namespace: N) {
  const language = useVtLanguage();
  // Explicit bound lng avoids mutable singleton changeLanguage and does not remount children.
  const { t } = useTranslation(namespace, {
    lng: language.language,
    useSuspense: false,
  });
  return { ...language, t };
}

/** Mount once at the app root, not in nested widgets or isolated previews. */
export function VtDocumentLanguage() {
  const { language } = useVtLanguage();
  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = indianLocales[language];
    return () => {
      document.documentElement.lang = previous;
    };
  }, [language]);
  return null;
}

/** Mount once per app root. Only metadata nodes are changed; source records stay original. */
export function VtDocumentMetadata({
  title,
  description: descriptionText,
  resetKey,
}: {
  title: string;
  description: string;
  resetKey?: string;
}) {
  useEffect(() => {
    const previousTitle = document.title;
    const description = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    const previousDescription = description?.content;
    const present = () => {
      if (document.title !== title) document.title = title;
      for (const current of document.querySelectorAll<HTMLMetaElement>(
        'meta[name="description"]',
      ))
        if (current.content !== descriptionText)
          current.content = descriptionText;
    };
    // Next may stream server metadata into the body after hydration/navigation.
    // Never rewrite content
    // records: respond only to head/metadata mutations, changing values as needed.
    const isMetadata = (node: Node) =>
      node instanceof Element &&
      (node.matches('title,meta[name="description"]') ||
        Boolean(node.querySelector('title,meta[name="description"]')));
    const observer = new MutationObserver((mutations) => {
      if (
        mutations.some(
          (mutation) =>
            document.head.contains(mutation.target) ||
            (mutation.target instanceof Element &&
              mutation.target.matches('title,meta[name="description"]')) ||
            [...mutation.addedNodes].some(isMetadata),
        )
      )
        present();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['content'],
    });
    present();
    return () => {
      observer.disconnect();
      document.title = previousTitle;
      if (description && previousDescription !== undefined)
        description.content = previousDescription;
    };
  }, [resetKey, title, descriptionText]);
  return null;
}
