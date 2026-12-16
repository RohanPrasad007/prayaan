'use client';
import { useQueueFilters, queueOffset, usePlatformQueue } from '@/lib/queue';
import { platformFetch } from '@/lib/platform';
import { Button } from '@vt/ui/components/button';
import { PageHeading, Panel } from '@/components/platform-shell';
import { useEffect, useMemo, useState } from 'react';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';

type Event = {
  id: string;
  actor_user_id: string;
  action: string;
  target_kind: string | null;
  target_id: string | null;
  reason: string | null;
  request_id: string | null;
  created_at: string;
};
type Person = { user_id: string; display_name: string };
const actions = [
  'ACCESS',
  'LOOKUP',
  'STAFF_ACCOUNT_LOOKUP',
  'STAFF_GRANT',
  'ASSIGN',
  'STATE',
  'NOTE',
  'MANUAL_DOCUMENT_REVIEW',
] as const;
const targets = [
  'USER',
  'ROUTE',
  'BUSINESS',
  'ORDER',
  'TRIP',
  'SUPPORT',
  'DISPUTE',
  'INCIDENT',
  'DRIVER',
  'VEHICLE',
] as const;
export default function AuditPage() {
  const { t, language } = useVtNamespace('vtAdminAccess');
  const [people, setPeople] = useState<Person[]>([]);
  const [namesUnavailable, setNamesUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void platformFetch<{ data: Person[] }>('/assignees', {
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (
          !Array.isArray(data) ||
          data.length > 4 ||
          data.some(
            (p) =>
              typeof p.user_id !== 'string' ||
              typeof p.display_name !== 'string',
          )
        )
          throw new Error();
        if (!controller.signal.aborted) setPeople(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setNamesUnavailable(true);
      });
    return () => controller.abort();
  }, []);
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(indianLocales[language], {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }),
    [language],
  );
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(indianLocales[language]),
    [language],
  );
  const [filters, setFilter] = useQueueFilters({ offset: '0' });
  const offset = queueOffset(filters.offset);
  const queue = usePlatformQueue<Event>(`/audit?offset=${offset}`);
  const { rows, next, error, loading: busy } = queue;
  const actionLabel = (value: string) => {
    const code = actions.find((code) => code === value);
    return code ? t(`auditView.actions.${code}`) : value;
  };
  const targetLabel = (value: string | null) => {
    const code = targets.find((code) => code === value);
    return code
      ? t(`auditView.targets.${code}`)
      : value || t('auditView.unspecified');
  };
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('superOnly')}
        title={t('audit')}
        description={t('auditHelp')}
      />
      <Panel>
        <h2 className="text-xl font-semibold text-slate-900">
          {t('auditView.history')}
        </h2>
        <p className="mt-2 text-sm font-medium text-emerald-800">
          {t('auditView.immutable')}
        </p>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          {t('auditView.bounded')}
        </p>
        <p
          className="mt-2 max-w-3xl text-sm text-slate-600"
          role={namesUnavailable ? 'status' : undefined}
        >
          {t(
            namesUnavailable
              ? 'auditView.namesUnavailable'
              : 'auditView.currentNames',
          )}
        </p>
        {error && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p>
              {t('auditUnavailable')} <code>{queue.errorCode}</code>
            </p>
            <Button className="mt-3 min-h-11" onClick={() => queue.reload()}>
              {t('retryQueue')}
            </Button>
          </div>
        )}
        <p role="status" className="my-5 text-sm text-slate-600">
          {busy
            ? t('loading')
            : error
              ? t('auditUnavailable')
              : t('onPage', {
                  count: rows.length,
                  total: numberFormatter.format(rows.length),
                })}
        </p>
        <table
          role="table"
          aria-label={t('auditView.history')}
          className="w-full table-fixed text-left text-sm"
        >
          <thead role="rowgroup" className="sr-only md:not-sr-only">
            <tr role="row" className="border-b text-slate-600">
              <th scope="col" className="w-1/4 pb-3">
                {t('time')}
              </th>
              <th scope="col" className="w-1/4 pb-3">
                {t('actor')} / {t('action')}
              </th>
              <th scope="col" className="pb-3">
                {t('target')} / {t('reason')}
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {(!error ? rows : []).map((row) => (
              <tr
                role="row"
                key={row.id}
                className="mb-4 block rounded-xl border border-slate-200 p-4 align-top md:mb-0 md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:p-0"
              >
                <td
                  role="cell"
                  className="block py-2 pr-3 break-words md:table-cell md:py-5"
                >
                  <time dateTime={row.created_at}>
                    {Number.isFinite(Date.parse(row.created_at))
                      ? dateFormatter.format(new Date(row.created_at))
                      : row.created_at}
                  </time>
                </td>
                <td
                  role="cell"
                  className="block py-2 pr-3 break-words md:table-cell md:py-5"
                >
                  <p className="font-semibold text-slate-900">
                    {actionLabel(row.action)}
                  </p>
                  <p className="mt-2 text-slate-600">
                    {people.find((p) => p.user_id === row.actor_user_id)
                      ?.display_name || t('auditView.staffAccount')}
                  </p>
                </td>
                <td
                  role="cell"
                  className="block py-2 break-words md:table-cell md:py-5"
                >
                  <p className="font-semibold">
                    {targetLabel(row.target_kind)}
                    {row.target_kind === 'USER' &&
                      people.some((p) => p.user_id === row.target_id) && (
                        <>
                          {' '}
                          ·{' '}
                          {
                            people.find((p) => p.user_id === row.target_id)
                              ?.display_name
                          }
                        </>
                      )}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-slate-700">
                    {row.reason || t('auditView.unspecified')}
                  </p>
                  <details className="mt-3">
                    <summary className="min-h-11 cursor-pointer py-3 font-medium text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2">
                      {t('auditView.details')}
                    </summary>
                    <dl className="space-y-3 rounded-lg bg-slate-50 p-3">
                      {(
                        [
                          ['eventId', row.id],
                          ['actorId', row.actor_user_id],
                          ['actionCode', row.action],
                          ['targetCode', row.target_kind],
                          ['targetId', row.target_id],
                          ['requestId', row.request_id],
                          ['originalTime', row.created_at],
                        ] as const
                      ).map(([key, value]) => (
                        <div key={key}>
                          <dt className="text-xs font-semibold text-slate-600">
                            {t(`auditView.${key}`)}
                          </dt>
                          <dd className="mt-1 font-mono text-xs break-all text-slate-900 select-text">
                            {value || t('auditView.unspecified')}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!busy && !rows.length && !error && (
          <p className="py-8 text-center text-slate-600">{t('empty')}</p>
        )}
        <nav
          aria-label={t('auditView.history')}
          className="mt-5 flex flex-wrap justify-between gap-3"
        >
          <Button
            variant="outline"
            className="min-h-11"
            disabled={busy || offset === 0}
            onClick={() =>
              setFilter('offset', String(Math.max(0, offset - 50)))
            }
          >
            {t('previous')}
          </Button>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={busy || !!error || next === null}
            onClick={() => next !== null && setFilter('offset', String(next))}
          >
            {t('next')}
          </Button>
        </nav>
      </Panel>
    </div>
  );
}
