'use client';
import { Input } from '@vt/ui/components/input';
import { NativeSelect } from '@vt/ui/components/native-select';
import { Button } from '@vt/ui/components/button';
import Link from 'next/link';
import { useQueueFilters } from '@/lib/queue';
import { useEffect, useRef, useState } from 'react';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, PlatformError } from '@/lib/platform';
import { indianLocales } from '@vt/i18n';
import { useRecordPresentation } from '@/i18n/use-record-presentation';
import { isDocumentId } from '@/lib/document-reviews';
type Lookup = {
  type: string;
  record: Record<string, string | null>;
  timeline: { kind: string; created_at: string }[];
};
export default function LookupPage() {
  const presentation = useRecordPresentation();
  const { t, language } = presentation;
  const [query, setQuery] = useQueueFilters({ type: 'business', ref: '' });
  const type = query.type,
    ref = query.ref;
  const scope = JSON.stringify([type, ref.trim()]);
  const validInput =
    ['business', 'order', 'trip'].includes(type) &&
    ref.trim().length >= 3 &&
    ref.trim().length <= 100;
  const summaryFields =
    type === 'business'
      ? ['name', 'kind', 'status', 'created_at']
      : type === 'order'
        ? ['status', 'placed_at']
        : ['status', 'planned_start_at', 'planned_end_at', 'created_at'];
  const lookupReturn = `/lookup?${new URLSearchParams({ type, ref: ref.trim() })}`;
  const requestVersion = useRef(0);
  useEffect(
    () => () => {
      requestVersion.current++;
    },
    [],
  );
  const setType = (value: string) => {
    requestVersion.current++;
    setBusy(null);
    setError(null);
    setResult(null);
    setQuery('type', value);
  };
  const setRef = (value: string) => {
    requestVersion.current++;
    setBusy(null);
    setError(null);
    setResult(null);
    setQuery('ref', value);
  };
  const [storedResult, setResult] = useState<{
    scope: string;
    data: Lookup;
  } | null>(null);
  const result = storedResult?.scope === scope ? storedResult.data : null;
  const [storedError, setError] = useState<{
    scope: string;
    code: string;
  } | null>(null);
  const error = storedError?.scope === scope ? storedError : null;
  const [busyScope, setBusy] = useState<string | null>(null);
  const busy = busyScope === scope;
  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!validInput) return;
    const version = ++requestVersion.current;
    setBusy(scope);
    setResult(null);
    setError(null);
    try {
      const found = await platformFetch<{ data: Lookup }>(
        `/lookup?type=${encodeURIComponent(type)}&ref=${encodeURIComponent(ref.trim())}`,
      );
      const data = found.data;
      if (
        !data ||
        data.type !== type ||
        !data.record ||
        typeof data.record.id !== 'string' ||
        !isDocumentId(data.record.id) ||
        (isDocumentId(ref.trim())
          ? data.record.id.toLowerCase() !== ref.trim().toLowerCase()
          : data.record.public_ref !== ref.trim()) ||
        !Array.isArray(data.timeline) ||
        data.timeline.length > 50 ||
        !data.timeline.every(
          (item) =>
            item &&
            typeof item.kind === 'string' &&
            typeof item.created_at === 'string',
        )
      )
        throw new PlatformError(
          'LOOKUP_RESPONSE_MISMATCH',
          502,
          'LOOKUP_RESPONSE_MISMATCH',
        );
      if (version === requestVersion.current)
        setResult({ scope, data: found.data });
    } catch (caught) {
      if (version === requestVersion.current)
        setError({
          scope,
          code:
            caught instanceof PlatformError &&
            caught.code &&
            /^[A-Z][A-Z0-9_]{1,79}$/.test(caught.code)
              ? caught.code
              : 'LOOKUP_UNAVAILABLE',
        });
    } finally {
      if (version === requestVersion.current) setBusy(null);
    }
  }
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('exactSearch')}
        title={t('lookup')}
        description={t('lookupHelp')}
      />
      <Panel>
        <p className="mb-4 text-sm text-slate-600">{t('lookupExample')}</p>
        <Link
          className="text-forest mb-5 inline-flex min-h-11 items-center text-sm font-semibold underline"
          href={`/records?${new URLSearchParams({ type: ['business', 'order', 'trip'].includes(type) ? type : 'business', q: ref.trim() })}`}
        >
          {t('broaderRecords')}
        </Link>
        <form
          onSubmit={search}
          className="flex flex-col gap-3 sm:flex-row sm:items-end [&_[data-slot=native-select-wrapper]]:w-full [&_select]:min-h-11 [&_select]:pr-9"
        >
          <label className="text-sm font-semibold sm:w-44">
            {t('type')}
            <NativeSelect
              aria-label={t('type')}
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="mt-2 w-full rounded-lg border p-3"
            >
              <option value="business">{t('types.business')}</option>
              <option value="order">{t('types.order')}</option>
              <option value="trip">{t('types.trip')}</option>
            </NativeSelect>
          </label>
          <label className="min-w-0 flex-1 text-sm font-semibold">
            {t('reference')}
            <Input
              value={ref}
              onChange={(event) => setRef(event.target.value)}
              minLength={3}
              maxLength={100}
              required
              className="mt-2 w-full rounded-lg border p-3"
              placeholder={t('hint')}
            />
          </label>
          <Button
            disabled={busy || !validInput}
            className="bg-forest min-h-11 rounded-lg px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {t(busy ? 'searching' : 'search')}
          </Button>
        </form>
      </Panel>
      {(!['business', 'order', 'trip'].includes(type) ||
        ref.trim().length > 100) && (
        <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm">
          {t('invalidLookupInput')}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error.code === 'NOT_FOUND'
            ? t('lookupNotFound', {
                type: presentation.type(type),
                reference: ref.trim(),
              })
            : t('lookupFailed')}{' '}
          <span className="font-mono">{error.code}</span>
        </p>
      )}
      {result && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Panel className="min-w-0">
            <h2 className="text-lg font-bold capitalize">
              {t('summary', { type: presentation.type(result.type) })}
            </h2>
            <p className="mt-3 font-semibold break-words">
              {result.record.public_ref || t('missingReference')}
            </p>
            <Link
              className="text-forest mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
              href={`/records/${result.type}/${result.record.id}?${new URLSearchParams({ returnTo: lookupReturn })}`}
            >
              {t('open')}
            </Link>
            <dl className="mt-4 divide-y text-sm">
              {summaryFields
                .filter((key) => result.record[key] !== undefined)
                .map((key) => {
                  const value = result.record[key];
                  return (
                    <div
                      key={key}
                      className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr]"
                    >
                      <dt className="font-semibold text-slate-500">
                        {presentation.field(key)}
                      </dt>
                      <dd className="break-all">
                        {presentation.value(key, value)}
                      </dd>
                    </div>
                  );
                })}
            </dl>
            <details className="mt-4">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
                {t('recordDetails')}
              </summary>
              <dl className="mt-3 grid gap-3 text-sm">
                {Object.entries(result.record)
                  .filter(
                    ([key]) =>
                      !summaryFields.includes(key) && key !== 'public_ref',
                  )
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-slate-600">
                        {presentation.field(key)}
                      </dt>
                      <dd className="break-all">
                        {presentation.value(key, value)}
                      </dd>
                    </div>
                  ))}
              </dl>
            </details>
          </Panel>
          <Panel className="min-w-0">
            <h2 className="text-lg font-bold">{t('timeline')}</h2>
            {result.timeline.length ? (
              <ol className="mt-4 space-y-3">
                {result.timeline.map((event, index) => (
                  <li
                    key={index}
                    className="rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-sm break-words"
                  >
                    <b>{event.kind}</b>
                    <span className="ml-2 text-slate-500">
                      {presentation.date(event.created_at)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-slate-500">{t('noTimeline')}</p>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
