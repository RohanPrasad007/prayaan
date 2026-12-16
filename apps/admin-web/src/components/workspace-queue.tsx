'use client';
import Link from 'next/link';
import { Button } from '@vt/ui/components/button';
import { Input } from '@vt/ui/components/input';
import { Badge } from '@vt/ui/components/badge';
import { NativeSelect } from '@vt/ui/components/native-select';
import { PageHeading, Panel } from './platform-shell';
import { useQueueFilters, usePlatformQueue, queueOffset } from '@/lib/queue';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { useMemo } from 'react';
import { isQueueField, isQueueState } from '@/i18n/queues';
import { workspaceReviewReturn } from '@/lib/review-navigation';
import { isDocumentId } from '@/lib/document-reviews';
export type WorkspaceRow = Record<string, unknown>;
export function WorkspaceQueue({
  kind,
}: {
  kind: 'eway' | 'ratings' | 'operations' | 'records';
}) {
  const { t, language } = useVtNamespace('vtAdminQueues');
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
  const statusLabel = (value: unknown) => {
    if (value == null) return '—';
    const code = String(value);
    return isQueueState(code)
      ? t(`states.${code}`)
      : t('unknownStatus', { code });
  };
  const original = (value: unknown) => (value == null ? '—' : String(value));
  const valueLabel = (key: string, value: unknown) => {
    if (value == null) return '—';
    if (typeof value === 'boolean') return t(value ? 'yes' : 'no');
    if (typeof value === 'number' && Number.isFinite(value))
      return numberFormatter.format(value);
    if (
      (key.endsWith('_at') || key === 'valid_until') &&
      typeof value === 'string' &&
      Number.isFinite(Date.parse(value))
    )
      return dateFormatter.format(new Date(value));
    return String(value);
  };
  const [filter, set] = useQueueFilters({
    status:
      kind === 'eway'
        ? 'NEEDS_REVIEW'
        : kind === 'ratings'
          ? 'PUBLISHED'
          : kind === 'operations'
            ? 'FAILED'
            : '',
    type: kind === 'operations' ? 'JOBS' : 'business',
    q: '',
    offset: '0',
  });
  const offset = queueOffset(filter.offset),
    query = new URLSearchParams({ offset: String(offset), limit: '25' });
  if (filter.status) query.set('status', filter.status);
  if (kind === 'operations' || kind === 'records')
    query.set('type', filter.type);
  if (kind === 'records') query.set('q', filter.q);
  const queue = usePlatformQueue<WorkspaceRow>(
    kind === 'records' && filter.q.trim().length < 2
      ? null
      : `/${kind}?${query}`,
  );
  const title = t(`titles.${kind}`);
  const states =
    kind === 'eway'
      ? ['NEEDS_REVIEW', 'REJECTED', 'EXPIRED', 'ALL']
      : kind === 'ratings'
        ? ['PUBLISHED', 'HIDDEN', 'ALL']
        : ['FAILED', 'PENDING', 'ALL'];
  const href = (row: WorkspaceRow) =>
    kind === 'eway' || kind === 'ratings'
      ? `/review-desk/${kind}/${encodeURIComponent(String(row.id))}?${new URLSearchParams({ returnTo: workspaceReviewReturn(kind, `/review-desk/${kind}?${new URLSearchParams({ status: filter.status, offset: String(offset) })}`) })}`
      : kind === 'records'
        ? `/records/${filter.type}/${row.id}`
        : null;
  const operationCard = (row: WorkspaceRow) => {
    const affected =
      isDocumentId(String(row.related_resource_id ?? '')) &&
      ['ORDER', 'CONSIGNMENT', 'TRIP', 'BUSINESS'].includes(
        String(row.related_resource_type).toUpperCase(),
      )
        ? `/records/${String(row.related_resource_type).toLowerCase()}/${row.related_resource_id}`
        : null;
    const deadLetter =
      row.status === 'FAILED' &&
      typeof row.dead_lettered_at === 'string' &&
      Number.isFinite(Date.parse(row.dead_lettered_at));
    const guidance = deadLetter
      ? 'deadLetterHelp'
      : row.status === 'PROCESSED'
        ? 'processedHelp'
        : ['PENDING', 'RETRY_WAIT', 'RUNNING'].includes(String(row.status))
          ? 'pendingWorkHelp'
          : row.status === 'UNAVAILABLE'
            ? 'unavailableWorkHelp'
            : row.status === 'FAILED'
              ? 'failedWorkHelp'
              : 'unknownWorkHelp';
    return (
      <Panel key={String(row.id)} className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {t(filter.type === 'OUTBOX' ? 'outboxItem' : 'jobItem')}
          </h2>
          <Badge
            variant="outline"
            className={
              row.status === 'FAILED' || row.status === 'UNAVAILABLE'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-slate-200 bg-slate-50 text-slate-800'
            }
          >
            {statusLabel(row.status)}
          </Badge>
        </div>
        {Boolean(row.kind) && (
          <p className="mt-3 text-sm break-words">
            {t('eventKind')}:{' '}
            {typeof row.kind === 'string' &&
            /^[A-Za-z][A-Za-z0-9_.:-]{1,79}$/.test(row.kind)
              ? row.kind
              : t('metadataUnavailable')}
          </p>
        )}
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          {t(guidance)}
        </p>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          {[
            'attempts',
            'last_error_code',
            'created_at',
            'updated_at',
            'available_at',
            'processed_at',
            'dead_lettered_at',
          ]
            .filter((key) => row[key] != null)
            .map((key) => (
              <div key={key} className="min-w-0">
                <dt className="text-slate-600">
                  {isQueueField(key)
                    ? t(`fields.${key}`)
                    : t('technicalField', { code: key })}
                </dt>
                <dd className="mt-1 break-words">
                  {key === 'last_error_code'
                    ? typeof row[key] === 'string' &&
                      /^[A-Z][A-Z0-9_]{1,79}$/.test(row[key])
                      ? String(row[key])
                      : t('metadataUnavailable')
                    : valueLabel(key, row[key])}
                </dd>
              </div>
            ))}
        </dl>
        {affected ? (
          <Link
            className="text-forest mt-4 inline-flex min-h-11 items-center font-semibold underline"
            href={affected}
          >
            {t('affected')}
          </Link>
        ) : (
          <p className="mt-4 text-sm text-slate-600">{t('noAffectedLink')}</p>
        )}
        <details className="mt-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">
            {t('workDetails')}
          </summary>
          <dl className="mt-2 space-y-3">
            {[
              'id',
              'related_resource_type',
              'related_resource_id',
              'aggregate_id',
            ]
              .filter((key) => row[key] != null)
              .map((key) => (
                <div key={key}>
                  <dt className="text-slate-600">
                    {isQueueField(key)
                      ? t(`fields.${key}`)
                      : t('technicalField', { code: key })}
                  </dt>
                  <dd className="break-all">{valueLabel(key, row[key])}</dd>
                </div>
              ))}
          </dl>
        </details>
      </Panel>
    );
  };
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('workspace')}
        title={title}
        description={t(`descriptions.${kind}`)}
      />
      {kind === 'operations' && (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          {t('operationsReadOnly')}
        </p>
      )}
      <Panel>
        <div className="flex flex-wrap items-end gap-3 [&_select]:min-h-11">
          {kind === 'records' ? (
            <>
              <label className="space-y-2">
                {t('recordType')}
                <NativeSelect
                  aria-label={t('recordType')}
                  value={filter.type}
                  onChange={(e) => set('type', e.target.value)}
                >
                  {(['business', 'order', 'consignment', 'trip'] as const).map(
                    (x) => (
                      <option key={x} value={x}>
                        {t(`types.${x}`)}
                      </option>
                    ),
                  )}
                </NativeSelect>
              </label>
              <label className="space-y-2">
                {t('search')}
                <Input
                  value={filter.q}
                  onChange={(e) => set('q', e.target.value)}
                  placeholder={t('searchHint')}
                  maxLength={100}
                />
              </label>
            </>
          ) : (
            <label className="space-y-2">
              {t('status')}
              <NativeSelect
                aria-label={t('status')}
                value={filter.status}
                onChange={(e) => set('status', e.target.value)}
              >
                {states.map((x) => (
                  <option key={x} value={x}>
                    {statusLabel(x)}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          {kind === 'operations' && (
            <label>
              {t('workType')}
              <NativeSelect
                aria-label={t('workType')}
                value={filter.type}
                onChange={(e) => set('type', e.target.value)}
              >
                <option value="JOBS">{t('types.JOBS')}</option>
                <option value="OUTBOX">{t('types.OUTBOX')}</option>
              </NativeSelect>
            </label>
          )}
          <Button
            variant="outline"
            className="min-h-11"
            onClick={queue.reload}
            disabled={queue.loading}
          >
            {t('refresh')}
          </Button>
        </div>
      </Panel>
      {kind === 'operations' && !queue.loading && !queue.error && (
        <p role="status" className="mt-4 text-sm text-slate-600">
          {t('workSnapshot', {
            count: queue.rows.length,
            total: numberFormatter.format(queue.rows.length),
            time: queue.checkedAt
              ? dateFormatter.format(new Date(queue.checkedAt))
              : t('observedUnavailable'),
          })}
        </p>
      )}
      {queue.error && (
        <p className="my-4 text-red-700" role="alert">
          {t('unavailable')}{' '}
          <span className="font-mono">{queue.errorCode}</span>
        </p>
      )}
      {queue.loading && (
        <p className="my-5" role="status">
          {t('loading')}
        </p>
      )}
      {!queue.loading && !queue.error && !queue.rows.length && (
        <p className="my-5">
          {kind === 'records' && filter.q.trim().length < 2
            ? t('searchEmpty')
            : t('empty')}
        </p>
      )}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {queue.rows.map((row) =>
          kind === 'operations' ? (
            operationCard(row)
          ) : (
            <Panel key={String(row.id)} className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="min-w-0 text-lg font-bold break-words">
                  {href(row) ? (
                    <Link
                      className="text-forest inline-flex min-h-11 items-center underline underline-offset-4"
                      href={href(row)!}
                    >
                      {original(
                        row.consignment_ref ??
                          row.public_ref ??
                          row.subject_name ??
                          row.kind ??
                          row.job_status ??
                          row.status,
                      )}
                    </Link>
                  ) : row.kind || row.related_resource_type ? (
                    original(row.kind ?? row.related_resource_type)
                  ) : (
                    t('workItem')
                  )}
                </h2>
                <Badge variant="outline">{statusLabel(row.status)}</Badge>
              </div>
              {kind === 'records' &&
              row.label &&
              row.label !== row.public_ref ? (
                <p className="mt-2 font-semibold break-words">
                  {String(row.label)}
                </p>
              ) : null}
              <dl
                className={`mt-4 grid text-sm ${kind === 'eway' ? 'gap-4 sm:grid-cols-2' : 'gap-2'}`}
              >
                {Object.entries(row)
                  .filter(([key]) =>
                    kind === 'eway'
                      ? [
                          'business_name',
                          'bill_number',
                          'valid_until',
                          'current_decision',
                        ].includes(key)
                      : kind === 'records'
                        ? ['public_ref', 'status'].includes(key)
                        : !['comment', 'id', 'status'].includes(key),
                  )
                  .map(([key, value]) => (
                    <div
                      key={key}
                      className={
                        kind === 'eway'
                          ? 'min-w-0 space-y-1'
                          : 'flex flex-wrap justify-between gap-2'
                      }
                    >
                      <dt className="text-muted-foreground">
                        {isQueueField(key)
                          ? t(`fields.${key}`)
                          : t('technicalField', { code: key })}
                      </dt>
                      <dd className="max-w-full break-all">
                        {valueLabel(key, value)}
                      </dd>
                    </div>
                  ))}
              </dl>
              {kind === 'eway' && (
                <details className="mt-4 text-sm">
                  <summary className="min-h-11 cursor-pointer py-3 text-slate-600">
                    {t('reviewGuidance')}
                  </summary>
                  <p className="mb-3 text-slate-600">{t('ewayBoundary')}</p>
                  <dl className="space-y-2">
                    {Object.entries(row)
                      .filter(
                        ([key]) =>
                          ![
                            'business_name',
                            'bill_number',
                            'valid_until',
                            'current_decision',
                            'status',
                          ].includes(key),
                      )
                      .map(([key, value]) => (
                        <div key={key}>
                          <dt className="text-slate-600">
                            {isQueueField(key)
                              ? t(`fields.${key}`)
                              : t('technicalField', { code: key })}
                          </dt>
                          <dd className="break-all">
                            {valueLabel(key, value)}
                          </dd>
                        </div>
                      ))}
                  </dl>
                </details>
              )}
              {row.comment ? (
                <p className="mt-4 rounded-xl border-l-4 border-emerald-600 bg-slate-50 p-4 text-sm leading-relaxed break-words whitespace-pre-wrap">
                  {String(row.comment)}
                </p>
              ) : null}
            </Panel>
          ),
        )}
      </div>
      <div className="mt-5 flex justify-between">
        <Button
          variant="outline"
          className="min-h-11"
          disabled={queue.loading || offset === 0}
          onClick={() => set('offset', String(Math.max(0, offset - 25)))}
        >
          {t('previous')}
        </Button>
        <Button
          variant="outline"
          className="min-h-11"
          disabled={queue.loading || !!queue.error || queue.next === null}
          onClick={() => set('offset', String(queue.next))}
        >
          {t('next')}
        </Button>
      </div>
    </div>
  );
}
