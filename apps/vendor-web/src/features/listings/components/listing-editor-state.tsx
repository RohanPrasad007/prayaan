'use client';
import { createContext, useContext, useEffect } from 'react';
export type ListingSectionState = { dirty: boolean; busy: boolean };
export const ListingEditorState = createContext<
  ((section: string, state: ListingSectionState) => void) | null
>(null);
/** Optional: standalone editors keep working outside the management workspace. */
export function useListingEditorState(
  section: string,
  dirty: boolean,
  busy: boolean,
) {
  const report = useContext(ListingEditorState);
  useEffect(() => {
    report?.(section, { dirty, busy });
  }, [report, section, dirty, busy]);
  useEffect(
    () => () => report?.(section, { dirty: false, busy: false }),
    [report, section],
  );
}
