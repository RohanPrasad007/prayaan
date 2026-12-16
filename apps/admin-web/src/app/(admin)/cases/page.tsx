'use client';
import { NativeSelect } from '@vt/ui/components/native-select';
import { Input } from '@vt/ui/components/input';
import Link from 'next/link';
import { useQueueFilters, queueOffset, usePlatformQueue } from '@/lib/queue';
import { Button } from '@vt/ui/components/button';
import { PageHeading, Panel } from '@/components/platform-shell';
import { type CaseRow } from '@/lib/platform';
import { useMemo, useState } from 'react';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { isCaseKind, isCaseState, caseSourceStates } from '@/i18n/cases';
import { isDocumentId } from '@/lib/document-reviews';
export default function Cases() {
  const { t, language } = useVtNamespace('vtAdminCases');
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
  const [filters, setFilter] = useQueueFilters({
    kind: '',
    status: '',
    businessId: '',
    olderThanHours: '',
    offset: '0',
  });
  const kind = filters.kind;
  const setKind = (value: string) => setFilter('kind', value);
  const status = filters.status;
  const setStatus = (value: string) => setFilter('status', value);
  const businessId = filters.businessId;
  const setBusinessId = (value: string) => setFilter('businessId', value);
  const olderThanHours = filters.olderThanHours;
  const setOlderThanHours = (value: string) =>
    setFilter('olderThanHours', value);
  const offset = queueOffset(filters.offset);
  const setOffset = (value: number) => setFilter('offset', String(value));
  const scope = JSON.stringify([
    kind,
    status,
    businessId,
    olderThanHours,
    offset,
  ]);
  const query = new URLSearchParams({ offset: String(offset), limit: '25' });
  if (kind) query.set('kind', kind);
  if (status) query.set('status', status);
  if (businessId) query.set('businessId', businessId);
  if (olderThanHours) query.set('olderThanHours', olderThanHours);
  const invalidFilter =
    (kind && !isCaseKind(kind)) ||
    (status && !caseSourceStates.some((value) => value === status)) ||
    (businessId && !isDocumentId(businessId)) ||
    (olderThanHours &&
      (!Number.isInteger(Number(olderThanHours)) ||
        Number(olderThanHours) < 1 ||
        Number(olderThanHours) > 720));
  const queue = usePlatformQueue<CaseRow>(
    invalidFilter ? null : `/cases?${query}`,
  );
  const [businessDraft, setBusinessDraft] = useState('');
  const [businessQuery, setBusinessQuery] = useState('');
  const businesses = usePlatformQueue<{
    id: string;
    label: string;
    public_ref: string;
  }>(
    businessQuery.length >= 2 && businessQuery === businessDraft.trim()
      ? `/records?${new URLSearchParams({ type: 'business', q: businessQuery, offset: '0', limit: '25' })}`
      : null,
  );
  const { rows, next, error, loading: busy } = queue;
  const loadedScope = scope;
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('workspace')}
        title={t('queue')}
        description={t('description')}
      />
      <Panel>
        <form
          className="mb-5 space-y-3 border-b border-slate-200 pb-5"
          onSubmit={(event) => {
            event.preventDefault();
            setBusinessQuery(businessDraft.trim());
            if (businessQuery === businessDraft.trim()) businesses.reload();
          }}
        >
          <label className="block text-sm font-semibold">
            {t('businessSearch')}
            <Input
              className="mt-2 min-h-11"
              value={businessDraft}
              onChange={(event) => setBusinessDraft(event.target.value)}
              minLength={2}
              maxLength={100}
            />
          </label>
          <p className="text-sm text-slate-600">{t('businessSearchHelp')}</p>
          <Button
            className="min-h-11"
            variant="outline"
            disabled={businessDraft.trim().length < 2}
          >
            {t('findBusiness')}
          </Button>
          {businesses.loading && <p role="status">{t('loading')}</p>}
          {businesses.error && <p role="alert">{t('businessSearchFailed')}</p>}
          {businessQuery &&
            businessQuery === businessDraft.trim() &&
            !businesses.loading &&
            !businesses.error &&
            !businesses.rows.length && (
              <p role="status">{t('businessNotFound')}</p>
            )}
          <ul className="space-y-2">
            {businesses.rows.map((business) => (
              <li key={business.id}>
                <Button
                  className="h-auto min-h-11 max-w-full text-left whitespace-normal"
                  variant="outline"
                  type="button"
                  onClick={() => {
                    setBusinessId(business.id);
                    setBusinessQuery('');
                  }}
                >
                  {business.label} · {business.public_ref}
                </Button>
              </li>
            ))}
          </ul>
        </form>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 [&_[data-slot=native-select-wrapper]]:w-full [&_select]:min-h-11 [&_select]:w-full [&_select]:pr-9">
          <label className="text-sm font-semibold">
            {t('type')}
            <NativeSelect
              aria-label={t('type')}
              value={kind}
              onChange={(event) => {
                setKind(event.target.value);
              }}
              className="mt-1 w-full rounded-lg border p-2"
            >
              <option value="">{t('allTypes')}</option>
              <option value="SUPPORT">{t('kinds.SUPPORT')}</option>
              <option value="DISPUTE">{t('kinds.DISPUTE')}</option>
              <option value="INCIDENT">{t('kinds.INCIDENT')}</option>
            </NativeSelect>
          </label>
          <label className="text-sm font-semibold">
            {t('status')}
            <NativeSelect
              aria-label={t('status')}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
              }}
              className="mt-1 min-h-11 w-full rounded-lg border p-2"
            >
              <option value="">{t('allStatuses')}</option>
              {caseSourceStates.map((value) => (
                <option key={value} value={value}>
                  {t(`states.${value}`)}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-sm font-semibold">
            {t('businessId')}
            <Input
              value={businessId}
              onChange={(event) => {
                setBusinessId(event.target.value);
              }}
              placeholder={t('exactUuid')}
              className="mt-1 w-full rounded-lg border p-2"
            />
          </label>
          <label className="text-sm font-semibold">
            {t('age')}
            <NativeSelect
              aria-label={t('age')}
              value={olderThanHours}
              onChange={(event) => {
                setOlderThanHours(event.target.value);
              }}
              className="mt-1 w-full rounded-lg border p-2"
            >
              <option value="">{t('anyAge')}</option>
              <option value="24">
                {t('older', { hours: numberFormatter.format(24) })}
              </option>
              <option value="48">
                {t('older', { hours: numberFormatter.format(48) })}
              </option>
              <option value="72">
                {t('older', { hours: numberFormatter.format(72) })}
              </option>
            </NativeSelect>
          </label>
        </div>
      </Panel>
      {invalidFilter && (
        <p role="alert" className="mt-5 rounded-xl bg-amber-50 p-4 text-sm">
          {t('invalidFilter')}{' '}
          <Link
            className="inline-flex min-h-11 items-center underline"
            href="/cases"
          >
            {t('clearFilters')}
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
          {t('unavailable')}{' '}
          <span className="font-mono">{queue.errorCode}</span>{' '}
          <Button onClick={() => queue.reload()}>{t('retry')}</Button>
        </p>
      )}
      <Panel className="mt-5 min-w-0">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold">{t('cases')}</h2>
          <span className="text-xs text-slate-500">
            {busy
              ? t('loading')
              : error || invalidFilter
                ? t('notRecorded')
                : t('onPage', { total: numberFormatter.format(rows.length) })}
          </span>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {(loadedScope === scope && !error ? rows : []).map((row) => (
            <article
              key={`${row.kind}-${row.id}`}
              className="min-w-0 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <span className="text-forest text-xs font-bold">
                  {isCaseKind(row.kind) ? t(`kinds.${row.kind}`) : row.kind}
                </span>
                <br />
                <Link
                  className="text-forest inline-flex min-h-11 items-center font-semibold break-words underline underline-offset-4"
                  href={`/cases/${row.kind}/${row.id}`}
                >
                  {row.title}
                </Link>
              </div>
              <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-600">{t('business')}</dt>
                  <dd className="break-words">
                    {row.business_ref || row.business_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-600">{t('status')}</dt>
                  <dd>
                    {isCaseState(row.status)
                      ? t(`states.${row.status}`)
                      : t('unknown', { code: row.status })}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-600">{t('assigned')}</dt>
                  <dd className="break-all">
                    {row.assigned_to || t('unassigned')}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-600">{t('created')}</dt>
                  <dd>
                    {Number.isFinite(Date.parse(row.created_at))
                      ? dateFormatter.format(new Date(row.created_at))
                      : row.created_at}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-600">{t('workState')}</dt>
                  <dd>
                    {row.internal_state && isCaseState(row.internal_state)
                      ? t(`states.${row.internal_state}`)
                      : t('notRecorded')}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">
                {t('caseNextStep')}
              </p>
            </article>
          ))}
        </div>
        {!invalidFilter && !busy && !rows.length && !error && (
          <p className="py-8 text-center text-slate-500">{t('empty')}</p>
        )}
        <div className="mt-5 flex justify-between">
          <Button
            disabled={busy || offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 25))}
            className="rounded-lg border px-4 py-2 disabled:opacity-40"
          >
            {t('previous')}
          </Button>
          <Button
            disabled={busy || loadedScope !== scope || !!error || next === null}
            onClick={() => setOffset(next!)}
            className="rounded-lg border px-4 py-2 disabled:opacity-40"
          >
            {t('next')}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
