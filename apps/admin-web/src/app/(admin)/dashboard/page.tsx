'use client';
import { Button } from '@vt/ui/components/button';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, PlatformError } from '@/lib/platform';
import {
  overviewSnapshot,
  overviewHealth,
  caseTotal,
  type OverviewSnapshot,
} from '@/lib/overview';

const queueKinds = ['support', 'disputes', 'incidents'] as const;
const queueFields = ['support_open', 'dispute_open', 'incident_open'] as const;
const caseKinds = ['SUPPORT', 'DISPUTE', 'INCIDENT'] as const;
const actionLink =
  'text-forest inline-flex min-h-11 items-center rounded-lg px-2 py-2 text-sm font-semibold underline underline-offset-4';
export default function Dashboard() {
  const { t, language } = useVtNamespace('vtAdminOverview');
  const dates = useMemo(
    () =>
      new Intl.DateTimeFormat(indianLocales[language], {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }),
    [language],
  );
  const numbers = useMemo(
    () => new Intl.NumberFormat(indianLocales[language]),
    [language],
  );
  const date = (value?: string | null) =>
    value ? dates.format(new Date(value)) : t('noUpdate');
  const count = (value?: number | null) =>
    value == null ? t('unknown') : numbers.format(value);
  const [now, setNow] = useState(() => Date.now());
  const [data, setData] = useState<OverviewSnapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const alive = useRef(false),
    busy = useRef(false);
  const refresh = useCallback(async () => {
    if (!alive.current || busy.current) return;
    busy.current = true;
    setLoading(true);
    setData(null);
    setError('');
    try {
      const result = await platformFetch<{ data: unknown }>('/overview');
      if (alive.current) {
        setData(overviewSnapshot(result.data));
        setNow(Date.now());
      }
    } catch (caught) {
      if (alive.current)
        setError(
          caught instanceof PlatformError &&
            caught.code &&
            /^[A-Z][A-Z0-9_]{1,79}$/.test(caught.code)
            ? caught.code
            : 'OVERVIEW_UNAVAILABLE',
        );
    } finally {
      busy.current = false;
      if (alive.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    void Promise.resolve().then(refresh);
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [refresh]);
  const health = overviewHealth(data, now),
    total = caseTotal(data);
  const partial =
    data &&
    (!data.checkedAt ||
      Object.values(data.cases).some((v) => v === null) ||
      Object.values(data.jobs).some((v) => v === null) ||
      Object.values(data.outbox).some((v) => v === null));
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('snapshotLabel')}
        title={t('title')}
        description={t('description')}
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="min-w-0 text-sm text-slate-600" role="status">
          <p>
            {loading
              ? t('loading')
              : data?.checkedAt
                ? t('checked', { time: date(data.checkedAt) })
                : t('noSnapshot')}
          </p>
          <p className="mt-1">{t('ageHelp')}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => void refresh()}
          disabled={loading}
          className="min-h-11 shrink-0"
        >
          {t('refresh')}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">
          {t('unavailable')} <span className="font-mono">{error}</span>
        </p>
      )}
      {partial && (
        <p
          role="status"
          className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
        >
          {t('partial')}
        </p>
      )}
      <section aria-labelledby="customer-work" className="space-y-4">
        <div>
          <h2 id="customer-work" className="text-xl font-bold">
            {t('customerWork')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t('caseScope')}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold">{t('cases')}</h3>
              <p className="text-3xl font-bold" aria-label={t('cases')}>
                {count(total)}
              </p>
            </div>
            {total === 0 && (
              <p className="mt-3 text-sm text-slate-600">{t('noCases')}</p>
            )}
            <ul className="mt-4 divide-y divide-slate-100">
              {queueKinds.map((kind, i) => (
                <li
                  key={kind}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <Link
                    className={actionLink}
                    href={`/cases?kind=${caseKinds[i]}&status=OPEN`}
                  >
                    {t(kind)}
                  </Link>
                  <span className="text-xl font-semibold">
                    {count(data?.cases[queueFields[i]])}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              className="bg-forest mt-4 inline-flex min-h-12 items-center justify-center rounded-xl px-5 py-3 font-semibold text-white"
              href="/cases?status=OPEN"
            >
              {t('openCases')}
            </Link>
          </Panel>
          <Panel>
            <h3 className="text-lg font-bold">{t('reviewsTitle')}</h3>
            <p className="mt-3 text-sm text-slate-600">{t('reviewScope')}</p>
            <Link className={`${actionLink} mt-4`} href="/review-desk">
              {t('review')}
            </Link>
          </Panel>
        </div>
      </section>
      <section aria-labelledby="system-health" className="mt-8 space-y-4">
        <div>
          <h2 id="system-health" className="text-xl font-bold">
            {t('systemHealth')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t('healthScope')}</p>
        </div>
        <div className="grid gap-4 xl:grid-cols-3">
          <Panel>
            <h3 className="text-base font-semibold">{t('worker')}</h3>
            <p
              role="status"
              className={`mt-3 text-2xl font-bold ${health === 'HEALTHY' ? 'text-forest' : health === 'UNKNOWN' ? 'text-slate-600' : 'text-amber-800'}`}
            >
              {t(
                (
                  {
                    UNKNOWN: 'unknown',
                    STALE: 'stale',
                    OLD: 'old',
                    HEALTHY: 'healthy',
                  } as const
                )[health],
              )}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {t('lastCompleted', { time: date(data?.worker.lastCompletedAt) })}
            </p>
            <p className="mt-3 text-sm text-slate-600">{t('heartbeatHelp')}</p>
          </Panel>
          <Panel>
            <h3 className="text-base font-semibold">{t('integration')}</h3>
            <dl className="mt-3 space-y-3">
              <div className="flex justify-between gap-3">
                <dt>{t('pendingRetry')}</dt>
                <dd className="font-bold">{count(data?.jobs.pending)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t('failedUnavailable')}</dt>
                <dd className="font-bold">{count(data?.jobs.failed)}</dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-col items-start">
              <Link
                className={actionLink}
                href="/operations?type=JOBS&status=FAILED"
              >
                {t('failed', { total: count(data?.jobs.failed) })}
              </Link>
              <Link
                className={actionLink}
                href="/operations?type=JOBS&status=PENDING"
              >
                {t('inspect')}
              </Link>
            </div>
          </Panel>
          <Panel>
            <h3 className="text-base font-semibold">{t('outbox')}</h3>
            <dl className="mt-3 space-y-3">
              <div className="flex justify-between gap-3">
                <dt>{t('pendingDelivery')}</dt>
                <dd className="font-bold">{count(data?.outbox.pending)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t('deadLetters')}</dt>
                <dd className="font-bold">
                  {count(data?.outbox.dead_lettered)}
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-col items-start">
              <Link
                className={actionLink}
                href="/operations?type=OUTBOX&status=FAILED"
              >
                {t('dead', { total: count(data?.outbox.dead_lettered) })}
              </Link>
              <Link
                className={actionLink}
                href="/operations?type=OUTBOX&status=PENDING"
              >
                {t('pendingOutbox')}
              </Link>
            </div>
          </Panel>
        </div>
      </section>
      <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <summary className="cursor-pointer text-sm font-semibold">
          {t('find')}
        </summary>
        <p className="mt-3 text-sm text-slate-600">{t('lookupHelp')}</p>
        <Link className={actionLink} href="/lookup">
          {t('lookup')}
        </Link>
      </details>
    </div>
  );
}
