import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { platformFetch, PlatformError } from './platform';
export function useQueueFilters<T extends Record<string, string>>(defaults: T) {
  const params = useSearchParams(),
    router = useRouter(),
    path = usePathname();
  const values = { ...defaults };
  for (const key of Object.keys(defaults))
    values[key as keyof T] = (params.get(key) ?? defaults[key]) as T[keyof T];
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'offset') next.delete('offset');
    router.replace(`${path}?${next}`, { scroll: false });
  };
  return [values, set] as const;
}
export function queueOffset(value: string) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 10000 ? n : 0;
}
export function usePlatformQueue<T>(path: string | null) {
  const [revision, setRevision] = useState(0);
  const scope = `${path}:${revision}`;
  const [result, setResult] = useState<{
    scope: string;
    data: T[];
    next: number | null;
    checkedAt: string | null;
  } | null>(null);
  const [failure, setFailure] = useState<{
    scope: string;
    message: string;
    code: string;
  } | null>(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    void platformFetch<{
      data: T[];
      nextOffset: number | null;
      checkedAt?: unknown;
    }>(path, {
      signal: controller.signal,
    })
      .then((value) => {
        if (
          !Array.isArray(value.data) ||
          value.data.length > 50 ||
          !(
            value.nextOffset === null ||
            (Number.isInteger(value.nextOffset) &&
              value.nextOffset >= 0 &&
              value.nextOffset <= 10000)
          )
        )
          throw new Error('Invalid queue response');
        if (!controller.signal.aborted)
          setResult({
            scope,
            data: value.data,
            next: value.nextOffset,
            checkedAt:
              typeof value.checkedAt === 'string' &&
              Number.isFinite(Date.parse(value.checkedAt))
                ? value.checkedAt
                : null,
          });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setFailure({
            scope,
            message:
              error instanceof Error ? error.message : 'Queue unavailable',
            code:
              error instanceof PlatformError &&
              error.code &&
              /^[A-Z][A-Z0-9_]{1,79}$/.test(error.code)
                ? error.code
                : 'QUEUE_UNAVAILABLE',
          });
      });
    return () => controller.abort();
  }, [path, scope]);
  const error = failure?.scope === scope ? failure.message : '';
  const current = result?.scope === scope && !error ? result : null;
  return {
    rows: current?.data ?? [],
    next: current?.next ?? null,
    checkedAt: current?.checkedAt ?? null,
    loading: Boolean(path) && !current && !error,
    error,
    errorCode: failure?.scope === scope ? failure.code : '',
    reload: useCallback(() => setRevision((v) => v + 1), []),
  };
}
