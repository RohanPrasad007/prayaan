'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { subjectReviewLink } from '@/lib/review-navigation';
import { useEffect, useState } from 'react';
import { useQueueFilters, queueOffset } from '@/lib/queue';
import { Button } from '@vt/ui/components/button';
import { Badge } from '@vt/ui/components/badge';
import { Alert, AlertDescription } from '@vt/ui/components/alert';
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from '@vt/ui/components/empty';
import { Field, FieldLabel } from '@vt/ui/components/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { PageHeading, Panel } from '@/components/platform-shell';
import { PlatformError } from '@/lib/platform';
import { indianLocales } from '@vt/i18n';
import { useVerificationPresentation } from '@/i18n/use-verification-presentation';
import { loadQueue, type DocumentRow } from '@/lib/document-reviews';

export default function DocumentReviewsPage() {
  const { t, language, date, number, documentLabel } =
    useVerificationPresentation();
  const [url, setUrl] = useQueueFilters({
    kind: '',
    status: 'NEEDS_REVIEW',
    offset: '0',
  });
  const params = useSearchParams();
  const returnTo = `/document-reviews?${params}`;
  const [refresh, setRefresh] = useState(0);
  const filter = {
    kind: url.kind,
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
  const [result, setResult] = useState<{
    scope: string;
    rows: DocumentRow[];
    next: number | null;
  } | null>(null);
  const [failure, setFailure] = useState<{
    scope: string;
    message: string;
  } | null>(null);
  const scope = JSON.stringify(filter);
  useEffect(() => {
    const controller = new AbortController();
    void loadQueue(filter.kind, filter.offset, controller.signal, filter.status)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ scope, rows: data.data, next: data.nextOffset });
          setFailure(null);
        }
      })
      .catch((error: unknown) => {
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
  }, [filter.kind, filter.offset, filter.status, scope]);
  const error = failure?.scope === scope ? failure.message : '';
  const current = result?.scope === scope && !error ? result : null;
  const loading = !current && !error;
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('documentEyebrow')}
        title={t('documentTitle')}
        description={t('documentHelp')}
      />
      <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        {t('queueWorkflow')}
      </p>
      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Field className="min-w-0 sm:max-w-xs">
            <FieldLabel htmlFor="document-status">{t('status')}</FieldLabel>
            <NativeSelect
              id="document-status"
              className="min-h-11"
              value={filter.status}
              onChange={(e) => setUrl('status', e.target.value)}
            >
              {(
                [
                  'NEEDS_REVIEW',
                  'REJECTED',
                  'EXPIRED',
                  'REVIEWED',
                  'ALL',
                ] as const
              ).map((x) => (
                <NativeSelectOption key={x} value={x}>
                  {t(`filters.${x}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field className="min-w-0 sm:max-w-xs">
            <FieldLabel htmlFor="document-kind">
              {t('submissionType')}
            </FieldLabel>
            <NativeSelect
              id="document-kind"
              className="min-h-11"
              value={filter.kind}
              onChange={(event) => setUrl('kind', event.target.value)}
            >
              <NativeSelectOption value="">
                {t('allSubmissions')}
              </NativeSelectOption>
              <NativeSelectOption value="DRIVER_ASSET">
                {t('driverKyc')}
              </NativeSelectOption>
              <NativeSelectOption value="VEHICLE_DOCUMENT">
                {t('vehicleCompliance')}
              </NativeSelectOption>
            </NativeSelect>
          </Field>
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() =>
              filter.offset ? setUrl('offset', '0') : setRefresh((v) => v + 1)
            }
          >
            {t('refresh')}
          </Button>
        </div>
      </Panel>
      <div className="mt-5 flex flex-col gap-4" aria-busy={loading}>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {t('unavailable')} <span className="font-mono">{error}</span>
            </AlertDescription>
          </Alert>
        )}
        {loading && <p role="status">{t('documentLoading')}</p>}
        {current && (
          <>
            <p role="status" className="text-muted-foreground text-sm">
              {t('documentCount', {
                count: current.rows.length,
                total: number(current.rows.length),
              })}
            </p>
            {current.rows.length === 0 ? (
              <Panel>
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>{t('documentEmpty')}</EmptyTitle>
                    <EmptyDescription>
                      {t('documentEmptyHelp')}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </Panel>
            ) : (
              current.rows.map((row) => (
                <Panel
                  key={`${row.kind}:${row.id}`}
                  className="min-w-0 border-slate-200"
                >
                  <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
                    <div className="flex w-full min-w-0 flex-1 flex-col gap-2 sm:w-auto">
                      <p className="text-muted-foreground text-sm">
                        {t(
                          row.kind === 'DRIVER_ASSET'
                            ? 'driverKyc'
                            : 'vehicleCompliance',
                        )}
                      </p>
                      <h2 className="text-lg font-semibold break-words">
                        <Link
                          className="text-forest inline-flex min-h-11 items-center underline underline-offset-4"
                          href={subjectReviewLink(
                            row.kind === 'DRIVER_ASSET' ? 'DRIVER' : 'VEHICLE',
                            row.subject_id,
                            returnTo,
                            row.id,
                          )}
                        >
                          {documentLabel(row.document_type)} ·{' '}
                          {row.subject_label ||
                            row.subject_ref ||
                            row.id.slice(0, 8)}
                        </Link>
                      </h2>
                      <dl className="mt-2 grid gap-4 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-slate-600">
                            {t('documentSubject')}
                          </dt>
                          <dd className="mt-1 font-medium break-words">
                            {row.subject_label ||
                              row.subject_ref ||
                              t('notRecorded')}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">
                            {t('documentBusiness')}
                          </dt>
                          <dd className="mt-1 font-medium break-words">
                            {row.business_name ||
                              (row.owner_business_id
                                ? t('notRecorded')
                                : t('notLinked'))}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">
                            {t('documentSubmitted')}
                          </dt>
                          <dd className="mt-1">{date(row.uploaded_at)}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">
                            {t('reviewExpiryIndia')}
                          </dt>
                          <dd className="mt-1">
                            {row.review_expires_on || t('notRecorded')}
                          </dd>
                        </div>
                      </dl>
                      <details className="mt-2 text-sm">
                        <summary className="min-h-11 cursor-pointer py-3 text-slate-600">
                          {t('documentReferences')}
                        </summary>
                        <p className="break-all">
                          {row.subject_ref || row.subject_id} · {row.id}
                          {row.owner_business_id
                            ? ` · ${row.owner_business_id}`
                            : ''}
                        </p>
                      </details>
                    </div>
                    <div className="flex flex-col items-start gap-2">
                      <p className="text-sm font-semibold text-slate-600">
                        {t('latestDocumentDecision')}
                      </p>
                      <Badge
                        variant={
                          row.latest_decision === 'SUSPECTED_FORGERY'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {row.latest_decision
                          ? t(`decisions.${row.latest_decision}`)
                          : t('awaiting')}
                      </Badge>
                      {row.reviewed_at && (
                        <span className="text-muted-foreground text-xs">
                          {date(row.reviewed_at)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <p className="max-w-xl text-sm text-slate-600">
                      {t('checkCurrentInWorkspace')}
                    </p>
                    <Link
                      className="text-forest inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
                      href={subjectReviewLink(
                        row.kind === 'DRIVER_ASSET' ? 'DRIVER' : 'VEHICLE',
                        row.subject_id,
                        returnTo,
                      )}
                    >
                      {t('completeReview')}
                    </Link>
                  </div>
                </Panel>
              ))
            )}
          </>
        )}
        <nav
          aria-label={t('pages')}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <Button
            variant="outline"
            className="min-h-11"
            disabled={loading || filter.offset === 0}
            onClick={() =>
              setFilter((value) => ({
                ...value,
                offset: Math.max(0, value.offset - 25),
              }))
            }
          >
            {t('previous')}
          </Button>
          <span className="text-sm">
            {t('page', { page: number(Math.floor(filter.offset / 25) + 1) })}
          </span>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={!current || current.next === null}
            onClick={() =>
              setFilter((value) => ({ ...value, offset: current!.next! }))
            }
          >
            {t('next')}
          </Button>
        </nav>
      </div>
    </div>
  );
}
