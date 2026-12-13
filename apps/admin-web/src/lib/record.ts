import { useEffect, useState, useCallback } from 'react';
import { platformFetch } from './platform';
export function usePlatformRecord<T>(path: string) {
  const [revision, setRevision] = useState(0),
    scope = `${path}:${revision}`;
  const [result, setResult] = useState<{ scope: string; data: T } | null>(null);
  const [failure, setFailure] = useState<{
    scope: string;
    message: string;
  } | null>(null);
  useEffect(() => {
    const c = new AbortController();
    void platformFetch<{ data: T }>(path, { signal: c.signal })
      .then((value) => {
        if (!c.signal.aborted) setResult({ scope, data: value.data });
      })
      .catch((e: unknown) => {
        if (!c.signal.aborted)
          setFailure({
            scope,
            message: e instanceof Error ? e.message : 'Record unavailable',
          });
      });
    return () => c.abort();
  }, [path, scope]);
  const error = failure?.scope === scope ? failure.message : '';
  const data = result?.scope === scope && !error ? result.data : null;
  return {
    data,
    error,
    loading: !data && !error,
    reload: useCallback(() => setRevision((x) => x + 1), []),
  };
}
