import { useEffect } from 'react';

/** Starts a screen load after commit and cancels it if the screen unmounts first. */
export function useInitialLoad(load: () => void | Promise<void>): void {
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
}
