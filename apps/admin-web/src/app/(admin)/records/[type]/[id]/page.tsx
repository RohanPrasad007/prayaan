'use client';
import { useParams, useSearchParams } from 'next/navigation';
import { exactLookupReturn } from '@/lib/review-navigation';
import Link from 'next/link';
import { Button } from '@vt/ui/components/button';
import { PageHeading, Panel } from '@/components/platform-shell';
import { usePlatformRecord } from '@/lib/record';
import { type WorkspaceRow } from '@/components/workspace-queue';
import { indianLocales } from '@vt/i18n';
import { useRecordPresentation } from '@/i18n/use-record-presentation';
import { isDocumentId } from '@/lib/document-reviews';
interface Workspace {
  record: WorkspaceRow;
  businesses: WorkspaceRow[];
  orders: WorkspaceRow[];
  consignments: WorkspaceRow[];
  trips: WorkspaceRow[];
  bank: WorkspaceRow[];
  cases: WorkspaceRow[];
  timeline?: WorkspaceRow[];
  bounded: true;
  settlementVerified: false;
}
export default function RecordPage() {
  const presentation = useRecordPresentation();
  const { t, language } = presentation;
  const lookupReturn = exactLookupReturn(useSearchParams().get('returnTo'));
  const { type, id } = useParams<{ type: string; id: string }>(),
    result = usePlatformRecord<Workspace>(`/records/${type}/${id}`),
    source = result.data;
  const groups = [
    'businesses',
    'orders',
    'consignments',
    'trips',
    'cases',
    'bank',
  ] as const;
  const data =
    source &&
    source.bounded === true &&
    source.settlementVerified === false &&
    source.record &&
    typeof source.record === 'object' &&
    !Array.isArray(source.record) &&
    source.record.id === id &&
    groups.every(
      (group) =>
        Array.isArray(source[group]) &&
        source[group].length <= 30 &&
        source[group].every(
          (row) => row && typeof row === 'object' && !Array.isArray(row),
        ),
    ) &&
    (!source.timeline ||
      (Array.isArray(source.timeline) &&
        source.timeline.length <= 50 &&
        source.timeline.every(
          (event) =>
            event && typeof event === 'object' && !Array.isArray(event),
        )))
      ? source
      : null;
  const summaryFields =
    type === 'business'
      ? ['name', 'kind', 'status', 'created_at']
      : type === 'order'
        ? ['status', 'placed_at']
        : ['status', 'created_at'];
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('context')}
        title={String(data?.record.public_ref ?? t('workspace'))}
        description={t('workspaceHelp')}
      />
      <Link
        href={lookupReturn ?? '/records'}
        className="text-forest mr-4 mb-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        {t(lookupReturn ? 'backLookup' : 'another')}
      </Link>
      <Button className="min-h-11" variant="outline" onClick={result.reload}>
        {t('refresh')}
      </Button>
      {result.error && (
        <p role="alert">
          {t('unavailable')}{' '}
          <span className="font-mono">{result.errorCode}</span>
        </p>
      )}
      {result.loading && <p role="status">{t('loading')}</p>}
      {source && !data && (
        <p role="alert" className="my-4 rounded-xl bg-amber-50 p-4">
          {t('invalidWorkspace')}
        </p>
      )}
      {data && (
        <>
          <Panel className="my-4">
            <h2 className="mb-4 text-lg font-semibold">
              {t('summary', { type: presentation.type(type) })}
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              {summaryFields
                .filter((key) => data.record[key] !== undefined)
                .map((key) => {
                  const value = data.record[key];
                  return (
                    <div key={key}>
                      <dt className="text-muted-foreground">
                        {presentation.field(key)}
                      </dt>
                      <dd className="break-words">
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
              <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
                {Object.entries(data.record)
                  .filter(([key]) => !summaryFields.includes(key))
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
          <Panel className="my-4">
            <h2 className="font-bold">{t('events')}</h2>
            {data.timeline?.length ? (
              data.timeline.map((event, index) => (
                <article
                  className="mt-3 rounded-xl border-l-4 border-slate-300 bg-slate-50 p-4 text-sm break-words"
                  key={index}
                >
                  {presentation.original(event.kind)} ·{' '}
                  {presentation.date(event.created_at)}
                </article>
              ))
            ) : (
              <p>{t(data.timeline ? 'noEvents' : 'eventsUnavailable')}</p>
            )}
          </Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            {(
              [
                'businesses',
                'orders',
                'consignments',
                'trips',
                'cases',
                'bank',
              ] as const
            ).map((group) => (
              <Panel key={group} className="min-w-0">
                <h2 className="font-bold">{t(`groups.${group}`)}</h2>
                <p className="text-muted-foreground text-xs">{t('bound')}</p>
                {group === 'bank' && (
                  <p className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
                    {t('bankBoundary')}
                  </p>
                )}
                {!data[group].length && <p className="mt-3">{t('empty')}</p>}
                {data[group].map((row) => {
                  const childType = {
                    businesses: 'business',
                    orders: 'order',
                    consignments: 'consignment',
                    trips: 'trip',
                    cases: 'case',
                    bank: 'bank',
                  }[group];
                  return (
                    <article
                      key={String(row.id)}
                      className="mt-4 min-w-0 rounded-xl border border-slate-200 p-4"
                    >
                      {group === 'cases' &&
                      isDocumentId(String(row.id)) &&
                      ['SUPPORT', 'DISPUTE', 'INCIDENT'].includes(
                        String(row.kind),
                      ) ? (
                        <Link
                          className="text-forest inline-flex min-h-11 items-center font-semibold break-words underline"
                          href={`/cases/${row.kind}/${row.id}`}
                        >
                          {String(row.title ?? row.kind)}
                        </Link>
                      ) : group !== 'bank' &&
                        group !== 'cases' &&
                        isDocumentId(String(row.id)) ? (
                        <Link
                          className="text-forest inline-flex min-h-11 items-center font-semibold break-words underline"
                          href={`/records/${childType}/${row.id}`}
                        >
                          {String(
                            row.name ?? row.public_ref ?? t('missingReference'),
                          )}
                        </Link>
                      ) : (
                        <p className="font-semibold break-words">
                          {group === 'bank'
                            ? `${presentation.original(row.payment_reference)} · ${presentation.original(row.purpose)}`
                            : String(
                                row.title ??
                                  row.name ??
                                  row.public_ref ??
                                  t('missingReference'),
                              )}
                        </p>
                      )}
                      <p className="break-words">
                        {group === 'bank'
                          ? presentation.bankStatus(row.status)
                          : presentation.status(row.status)}{' '}
                        {row.amount_minor != null ? (
                          <>
                            ·{' '}
                            {t('paise', {
                              amount: presentation.number(row.amount_minor),
                            })}
                          </>
                        ) : (
                          ''
                        )}
                      </p>
                    </article>
                  );
                })}
              </Panel>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
