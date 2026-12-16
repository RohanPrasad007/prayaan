'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Input } from '@vt/ui/components/input';
import { subjectReviewLink } from '@/lib/review-navigation';
import { useVerificationPresentation } from '@/i18n/use-verification-presentation';
import { indianLocales } from '@vt/i18n';
import { useQueueFilters, queueOffset } from '@/lib/queue';
import { Button } from '@vt/ui/components/button';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, PlatformError } from '@/lib/platform';
import { isEntityKind, type EntityKind } from '@/lib/entity-verifications';
import { isDocumentId } from '@/lib/document-reviews';
import { entityQueueProgress } from '@/lib/entity-queue-progress';

type Row = {
  kind: EntityKind;
  id: string;
  label: string;
  public_ref: string;
  business_name: string;
  status: string;
  created_at?: string;
  required_documents?: number;
  reviewed_documents?: number;
  documents?: {
    id: string;
    documentType: string;
    uploaded: boolean;
    current: boolean;
    reviewDecision: string | null;
  }[];
};
export default function VerificationsPage() {
  const { t, language, date, number, documentLabel, documentStatus } =
    useVerificationPresentation();
  const [url, setUrl] = useQueueFilters({
    kind: '',
    status: 'NEEDS_REVIEW',
    offset: '0',
    search: '',
  });
  const params = useSearchParams();
  const returnTo = `/verifications?${params}`;
  const [refresh, setRefresh] = useState(0);
  const filter = {
    kind: url.kind,
    search: url.search,
    status: url.status,
    offset: queueOffset(url.offset),
    refresh,
  };
  const setFilter = (change: (value: typeof filter) => typeof filter) => {
    const next = change(filter);
    if (next.refresh !== filter.refresh) setRefresh(next.refresh);
    else if (next.kind !== filter.kind) setUrl('kind', next.kind);
    else if (next.status !== filter.status) setUrl('status', next.status);
    else setUrl('offset', String(next.offset));
  };
  const scope = JSON.stringify(filter);
  const [result, setResult] = useState<{
    scope: string;
    rows: Row[];
    next: number | null;
  } | null>(null);
  const [failure, setFailure] = useState<{
    scope: string;
    message: string;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({
      limit: '25',
      offset: String(filter.offset),
    });
    if (filter.kind) query.set('kind', filter.kind);
    query.set('status', filter.status);
    if (filter.search) query.set('search', filter.search);
    platformFetch<{ data: Row[]; nextOffset: number | null }>(
      `/verifications?${query}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (
          !Array.isArray(data.data) ||
          data.data.length > 25 ||
          !data.data.every(
            (r) =>
              r &&
              isEntityKind(r.kind) &&
              isDocumentId(r.id) &&
              (!filter.kind || r.kind === filter.kind) &&
              (r.documents === undefined ||
                (Array.isArray(r.documents) &&
                  r.documents.every(
                    (d) =>
                      d &&
                      isDocumentId(d.id) &&
                      typeof d.documentType === 'string' &&
                      typeof d.uploaded === 'boolean' &&
                      typeof d.current === 'boolean' &&
                      (d.reviewDecision === null ||
                        typeof d.reviewDecision === 'string'),
                  ))) &&
              ['label', 'public_ref', 'business_name', 'status'].every(
                (k) => typeof r[k as keyof Row] === 'string',
              ),
          ) ||
          !(data.nextOffset === null || data.nextOffset === filter.offset + 25)
        )
          throw new Error('Invalid queue response');
        if (!controller.signal.aborted) {
          setResult({ scope, rows: data.data, next: data.nextOffset });
          setFailure(null);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setFailure({
            scope,
            message:
              error instanceof PlatformError &&
              error.code &&
              /^[A-Z][A-Z0-9_]{1,79}$/.test(error.code)
                ? error.code
                : 'QUEUE_UNAVAILABLE',
          });
      });
    return () => controller.abort();
  }, [filter.kind, filter.offset, filter.status, filter.search, scope]);
  const error = failure?.scope === scope ? failure.message : null;
  const current = result?.scope === scope && !error ? result : null;
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('help')}
      />
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 text-sm font-semibold">
            <label htmlFor="review-status">{t('status')}</label>
            <NativeSelect
              id="review-status"
              aria-label={t('status')}
              className="min-h-11"
              value={filter.status}
              onChange={(e) => setUrl('status', e.target.value)}
            >
              {(['NEEDS_REVIEW', 'REJECTED', 'ALL'] as const).map((x) => (
                <option key={x} value={x}>
                  {t(`filters.${x}`)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-2 text-sm font-semibold">
            <label htmlFor="entity-kind">{t('type')}</label>
            <NativeSelect
              id="entity-kind"
              className="min-h-11"
              value={filter.kind}
              onChange={(e) => setUrl('kind', e.target.value)}
            >
              <NativeSelectOption value="">{t('both')}</NativeSelectOption>
              <NativeSelectOption value="DRIVER">
                {t('drivers')}
              </NativeSelectOption>
              <NativeSelectOption value="VEHICLE">
                {t('vehicles')}
              </NativeSelectOption>
            </NativeSelect>
          </div>
        </div>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setUrl(
              'search',
              String(new FormData(e.currentTarget).get('search') ?? '').trim(),
            );
          }}
        >
          <div className="min-w-0 flex-1 basis-64 space-y-2">
            <label htmlFor="review-search" className="text-sm font-semibold">
              {t('searchLabel')}
            </label>
            <Input
              id="review-search"
              name="search"
              className="min-h-11"
              key={url.search}
              defaultValue={url.search}
              maxLength={100}
            />
          </div>
          <Button type="submit" className="bg-forest min-h-11 text-white">
            {t('search')}
          </Button>
          {url.search && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setUrl('search', '');
              }}
            >
              {t('clear')}
            </Button>
          )}
        </form>
        <Button
          variant="outline"
          disabled={!current && !error}
          className="mt-4 min-h-11"
          onClick={() => {
            if (filter.offset) setUrl('offset', '0');
            else setRefresh((v) => v + 1);
          }}
        >
          {t('refresh')}
        </Button>
      </Panel>
      {error && (
        <p role="alert" className="my-4 rounded-xl bg-red-50 p-4 text-red-700">
          {t('unavailable')} <span className="font-mono">{error}</span>
        </p>
      )}
      {!current && !error && (
        <p role="status" className="my-5 rounded-xl border bg-white p-4">
          {t('loading')}
        </p>
      )}
      {current && (
        <>
          <p role="status" className="my-5 text-sm text-slate-600">
            {t('count', {
              count: current.rows.length,
              total: number(current.rows.length),
            })}
          </p>
          {current.rows.length === 0 && (
            <Panel>
              <h2 className="font-semibold">{t('empty')}</h2>
              <p>{t('emptyHelp')}</p>
            </Panel>
          )}
          <div className="space-y-3">
            {current.rows.map((row) => {
              const progress = entityQueueProgress(row);
              const approved = ['APPROVED', 'VERIFIED'].includes(row.status);
              const pending = [
                'PENDING',
                'SUBMITTED',
                'MANUAL_REVIEW',
              ].includes(row.status);
              return (
                <Panel key={`${row.kind}:${row.id}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-semibold break-words">
                        {row.label}
                      </h2>
                      <p className="mt-1 text-sm break-words text-slate-600">
                        {row.business_name}
                      </p>
                    </div>
                    <span
                      className={`self-start rounded-lg px-3 py-2 text-sm font-semibold ${approved ? 'text-forest bg-emerald-50' : row.status === 'REJECTED' ? 'bg-red-50 text-red-800' : 'bg-slate-100 text-slate-800'}`}
                    >
                      {approved
                        ? t('approved')
                        : row.status === 'REJECTED'
                          ? t('rejected')
                          : pending
                            ? progress.ready
                              ? t('ready')
                              : t('needs')
                            : t('unknownState', { code: row.status })}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1 text-sm text-slate-600">
                      <p>
                        {t(row.kind === 'DRIVER' ? 'driver' : 'vehicle')} ·{' '}
                        {row.public_ref}
                      </p>
                      <p>{t('registered', { time: date(row.created_at) })}</p>
                    </div>
                    <Button asChild className="min-h-11 shrink-0">
                      <Link
                        href={subjectReviewLink(row.kind, row.id, returnTo)}
                      >
                        {t(
                          row.kind === 'DRIVER' ? 'openDriver' : 'openVehicle',
                        )}
                      </Link>
                    </Button>
                  </div>
                  <p className="mt-2 text-sm">
                    {progress.known ? (
                      <>
                        {t('progress', {
                          reviewed: number(row.reviewed_documents!),
                          required: number(row.required_documents!),
                        })}{' '}
                        {t(
                          progress.ready
                            ? approved
                              ? 'approvedHelp'
                              : 'readyHelp'
                            : progress.inconsistent
                              ? 'inconsistentProgress'
                              : 'remaining',
                        )}
                      </>
                    ) : (
                      t('checkProgress')
                    )}
                  </p>
                  <details className="mt-3 border-t border-slate-100 pt-3">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
                      {t('inspectDocuments')}
                    </summary>
                    <ul
                      className="mt-2 grid gap-2 text-sm sm:grid-cols-2"
                      aria-label={t('documentsFor', { name: row.label })}
                    >
                      {(row.kind === 'DRIVER'
                        ? ['AADHAAR_FRONT', 'DRIVING_LICENSE']
                        : [
                            'REGISTRATION_CERTIFICATE',
                            'FITNESS_CERTIFICATE',
                            'INSURANCE_POLICY',
                            'POLLUTION_UNDER_CONTROL',
                          ]
                      ).map((type) => {
                        const doc = row.documents?.find(
                          (d) => d.documentType === type,
                        );
                        return (
                          <li key={type}>
                            {doc?.id ? (
                              <Link
                                className="inline-flex min-h-11 items-center rounded-lg py-2 underline underline-offset-4"
                                href={subjectReviewLink(
                                  row.kind,
                                  row.id,
                                  returnTo,
                                  doc.id,
                                )}
                              >
                                {documentLabel(type)} · {documentStatus(doc)}
                              </Link>
                            ) : (
                              <span>
                                {documentLabel(type)} ·{' '}
                                {row.documents
                                  ? t('missing')
                                  : t('checkUpload')}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </Panel>
              );
            })}
          </div>

          <nav
            aria-label={t('queuePages')}
            className="mt-5 flex flex-wrap items-center gap-3"
          >
            <Button
              disabled={filter.offset === 0}
              className="min-h-11"
              onClick={() =>
                setFilter((v) => ({ ...v, offset: Math.max(0, v.offset - 25) }))
              }
            >
              {t('previous')}
            </Button>
            <Button
              disabled={current.next === null}
              className="min-h-11"
              onClick={() =>
                setFilter((v) => ({ ...v, offset: current.next! }))
              }
            >
              {t('next')}
            </Button>
            <p className="text-sm text-slate-600">
              {t('page', { page: number(Math.floor(filter.offset / 25) + 1) })}
            </p>
          </nav>
        </>
      )}
    </div>
  );
}
