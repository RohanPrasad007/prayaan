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
import { shortDate } from '@/lib/platform';
import {
  decisionLabels,
  kindLabel,
  loadQueue,
  type DocumentRow,
} from '@/lib/document-reviews';

export default function DocumentReviewsPage() {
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
              error instanceof Error ? error.message : 'Queue unavailable',
          });
      });
    return () => controller.abort();
  }, [filter.kind, filter.offset, filter.status, scope]);
  const error = failure?.scope === scope ? failure.message : '';
  const current = result?.scope === scope && !error ? result : null;
  const loading = !current && !error;
  return (
    <>
      <PageHeading
        eyebrow="Independent evidence review"
        title="Document Review"
        description="Newest submitted first. Inspect Driver KYC and vehicle documents; use the subject workspace for the complete review. Human review does not establish government or issuer authenticity."
      />
      <label className="mb-4 block text-sm font-semibold">
        Review status
        <NativeSelect
          aria-label="Review status"
          value={filter.status}
          onChange={(e) => setUrl('status', e.target.value)}
        >
          {['NEEDS_REVIEW', 'REJECTED', 'EXPIRED', 'REVIEWED', 'ALL'].map(
            (x) => (
              <option key={x} value={x}>
                {x.replaceAll('_', ' ')}
              </option>
            ),
          )}
        </NativeSelect>
      </label>
      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Field className="max-w-xs">
            <FieldLabel htmlFor="document-kind">Submission type</FieldLabel>
            <NativeSelect
              id="document-kind"
              value={filter.kind}
              onChange={(event) => setUrl('kind', event.target.value)}
            >
              <NativeSelectOption value="">All submissions</NativeSelectOption>
              <NativeSelectOption value="DRIVER_ASSET">
                Driver KYC
              </NativeSelectOption>
              <NativeSelectOption value="VEHICLE_DOCUMENT">
                Vehicle compliance
              </NativeSelectOption>
            </NativeSelect>
          </Field>
          <Button
            variant="outline"
            onClick={() =>
              filter.offset ? setUrl('offset', '0') : setRefresh((v) => v + 1)
            }
          >
            Refresh queue
          </Button>
        </div>
      </Panel>
      <div className="mt-5 flex flex-col gap-4" aria-busy={loading}>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {error} No prior-page evidence is shown. Refresh to retry.
            </AlertDescription>
          </Alert>
        )}
        {loading && <p role="status">Loading document submissions…</p>}
        {current && (
          <>
            <p role="status" className="text-muted-foreground text-sm">
              {current.rows.length} submissions on this page · Newest submitted
              first. Status filters separate unreviewed, rejected and expired
              evidence.
            </p>
            {current.rows.length === 0 ? (
              <Panel>
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>No submitted documents</EmptyTitle>
                    <EmptyDescription>
                      No submissions match this filter. Refresh after a Driver
                      or Fleet member completes an upload.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </Panel>
            ) : (
              current.rows.map((row) => (
                <Panel key={`${row.kind}:${row.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-col gap-2">
                      <p className="text-muted-foreground text-sm">
                        {kindLabel(row.kind)}
                      </p>
                      <h2 className="font-semibold">
                        <Link
                          className="underline underline-offset-4"
                          href={subjectReviewLink(
                            row.kind === 'DRIVER_ASSET' ? 'DRIVER' : 'VEHICLE',
                            row.subject_id,
                            returnTo,
                            row.id,
                          )}
                        >
                          {row.document_type.replaceAll('_', ' ')} ·{' '}
                          {row.subject_label ||
                            row.subject_ref ||
                            row.id.slice(0, 8)}
                        </Link>
                      </h2>
                      <Link
                        className="text-sm underline"
                        href={subjectReviewLink(
                          row.kind === 'DRIVER_ASSET' ? 'DRIVER' : 'VEHICLE',
                          row.subject_id,
                          returnTo,
                        )}
                      >
                        Open complete subject review
                      </Link>
                      <p className="text-sm">
                        Submitted {shortDate(row.uploaded_at)}
                        {row.review_expires_on
                          ? ` · Review expiry ${row.review_expires_on}`
                          : ''}
                      </p>
                      <p className="text-muted-foreground text-xs break-all">
                        {row.subject_ref || row.subject_id} ·{' '}
                        {row.business_name ||
                          row.owner_business_id ||
                          'Not linked'}
                      </p>
                    </div>
                    <div className="flex flex-col items-start gap-2">
                      <Badge
                        variant={
                          row.latest_decision === 'SUSPECTED_FORGERY'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {row.latest_decision
                          ? decisionLabels[row.latest_decision]
                          : 'Awaiting review'}
                      </Badge>
                      {row.reviewed_at && (
                        <span className="text-muted-foreground text-xs">
                          {shortDate(row.reviewed_at)}
                        </span>
                      )}
                    </div>
                  </div>
                </Panel>
              ))
            )}
          </>
        )}
        <nav
          aria-label="Document queue pages"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <Button
            variant="outline"
            disabled={loading || filter.offset === 0}
            onClick={() =>
              setFilter((value) => ({
                ...value,
                offset: Math.max(0, value.offset - 25),
              }))
            }
          >
            Previous page
          </Button>
          <span className="text-sm">
            Page {Math.floor(filter.offset / 25) + 1}
          </span>
          <Button
            variant="outline"
            disabled={!current || current.next === null}
            onClick={() =>
              setFilter((value) => ({ ...value, offset: current!.next! }))
            }
          >
            Next page
          </Button>
        </nav>
      </div>
    </>
  );
}
