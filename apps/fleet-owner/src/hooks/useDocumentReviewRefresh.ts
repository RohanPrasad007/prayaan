import { useCallback, useEffect, useRef, useState } from 'react';

/** Read-only refresh. Never remount the page or touch auth, navigation or form state. */
export function useDocumentReviewRefresh(
  load: () => Promise<void>,
  awaiting: boolean,
) {
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flight = useRef<Promise<void> | null>(null);
  const lastAttempt = useRef(0);
  const live = useRef(false);
  const budget = useRef(5);
  const refresh = useCallback(
    (manual = false) => {
      if (flight.current) return flight.current;
      if (!manual && Date.now() - lastAttempt.current < 10000)
        return Promise.resolve();
      lastAttempt.current = Date.now();
      if (manual) budget.current = 5;
      setRefreshing(true);
      const task = load()
        .then(() => {
          if (live.current) {
            setLastUpdated(new Date().toISOString());
            setError(null);
          }
        })
        .catch(() => {
          if (live.current)
            setError(
              'Current review state could not be refreshed. Retry before relying on this status.',
            );
        })
        .finally(() => {
          flight.current = null;
          if (live.current) setRefreshing(false);
        });
      flight.current = task;
      return task;
    },
    [load],
  );
  useEffect(() => {
    live.current = true;
    const visible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('focus', visible);
    document.addEventListener('visibilitychange', visible);
    return () => {
      live.current = false;
      window.removeEventListener('focus', visible);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [refresh]);
  useEffect(() => {
    if (!awaiting) return;
    const timer = setInterval(() => {
      if (
        document.visibilityState !== 'visible' ||
        flight.current ||
        budget.current <= 0
      )
        return;
      budget.current--;
      void refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [awaiting, refresh]);
  return { refresh, lastUpdated, refreshing, error };
}
