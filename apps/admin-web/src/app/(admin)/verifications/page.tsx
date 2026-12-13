'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Input } from '@vt/ui/components/input';
import { subjectReviewLink } from '@/lib/review-navigation';
import { documentLabel, documentStatus } from '@/lib/verification-labels';
import { useQueueFilters, queueOffset } from '@/lib/queue';
import { Button } from '@vt/ui/components/button';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, shortDate } from '@/lib/platform';
import { isEntityKind, type EntityKind } from '@/lib/entity-verifications';
import { isDocumentId } from '@/lib/document-reviews';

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
          setFailure({ scope, message: error.message || 'Queue unavailable' });
      });
    return () => controller.abort();
  }, [filter.kind, filter.offset, filter.status, filter.search, scope]);
  const error = failure?.scope === scope ? failure.message : null;
  const current = result?.scope === scope && !error ? result : null;
  return (
    <>
      <PageHeading
        eyebrow="Driver KYC and vehicle compliance"
        title="Driver and vehicle reviews"
        description="Newest registered first. Review each document in one workspace, then give a separate final approval. Human review does not establish issuer authenticity."
      />
      <label className="mb-4 block text-sm font-semibold">
        Review status
        <NativeSelect
          aria-label="Review status"
          value={filter.status}
          onChange={(e) => setUrl('status', e.target.value)}
        >
          {['NEEDS_REVIEW', 'REJECTED', 'ALL'].map((x) => (
            <option key={x} value={x}>
              {x.replaceAll('_', ' ')}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Panel>
        <form
          className="mb-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setUrl(
              'search',
              String(new FormData(e.currentTarget).get('search') ?? '').trim(),
            );
          }}
        >
          <label htmlFor="review-search">
            Search registration, Driver name or business
          </label>
          <Input
            id="review-search"
            name="search"
            key={url.search}
            defaultValue={url.search}
            maxLength={100}
          />
          <Button type="submit">Search reviews</Button>
          {url.search && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUrl('search', '');
              }}
            >
              Clear search
            </Button>
          )}
        </form>
        <label htmlFor="entity-kind">Review type</label>
        <NativeSelect
          id="entity-kind"
          value={filter.kind}
          onChange={(e) => setUrl('kind', e.target.value)}
        >
          <NativeSelectOption value="">Drivers and vehicles</NativeSelectOption>
          <NativeSelectOption value="DRIVER">Drivers</NativeSelectOption>
          <NativeSelectOption value="VEHICLE">Vehicles</NativeSelectOption>
        </NativeSelect>
        <Button
          variant="outline"
          onClick={() => {
            if (filter.offset) setUrl('offset', '0');
            else setRefresh((v) => v + 1);
          }}
        >
          Refresh queue
        </Button>
      </Panel>
      {error && (
        <p role="alert">{error}. No previous queue results are shown.</p>
      )}
      {!current && !error && <p role="status">Loading verification queue…</p>}
      {current && (
        <>
          <p role="status">
            {current.rows.length} reviews on this page · Newest registered
            first.
          </p>
          {current.rows.length === 0 && (
            <Panel>
              <h2 className="font-semibold">No matching reviews</h2>
              <p>
                Change search or filters, or refresh after a new Driver or
                vehicle is registered.
              </p>
            </Panel>
          )}
          {current.rows.map((row) => (
            <Panel key={`${row.kind}:${row.id}`}>
              <h2 className="text-lg font-semibold break-words">{row.label}</h2>
              <Button asChild className="my-3">
                <Link href={subjectReviewLink(row.kind, row.id, returnTo)}>
                  Open {row.kind === 'DRIVER' ? 'Driver' : 'vehicle'} review
                </Link>
              </Button>
              <p>
                {row.kind === 'DRIVER' ? 'Driver' : 'Vehicle'} ·{' '}
                {row.public_ref} · {row.business_name} ·{' '}
                {['APPROVED', 'VERIFIED'].includes(row.status)
                  ? 'Approved'
                  : row.status === 'REJECTED'
                    ? 'Rejected'
                    : row.reviewed_documents === row.required_documents &&
                        typeof row.required_documents === 'number'
                      ? 'Ready for final approval'
                      : 'Documents need review'}
              </p>
              <p className="mt-2 text-sm">
                {typeof row.reviewed_documents === 'number' &&
                typeof row.required_documents === 'number'
                  ? `${row.reviewed_documents} of ${row.required_documents} required documents reviewed. ${row.reviewed_documents === row.required_documents ? (['APPROVED', 'VERIFIED'].includes(row.status) ? 'Approval recorded.' : 'Open the workspace for final eligibility and approval.') : 'Review the remaining documents.'}`
                  : 'Open the workspace to check document progress.'}{' '}
                Registered {shortDate(row.created_at)}.
              </p>
              <ul
                className="mt-3 flex flex-wrap gap-3"
                aria-label={`Documents for ${row.label}`}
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
                          className="underline"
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
                            ? 'Missing upload'
                            : 'Open workspace to check upload'}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ))}

          <div className="mt-4 flex gap-3">
            <Button
              disabled={filter.offset === 0}
              onClick={() =>
                setFilter((v) => ({ ...v, offset: Math.max(0, v.offset - 25) }))
              }
            >
              Previous page
            </Button>
            <Button
              disabled={current.next === null}
              onClick={() =>
                setFilter((v) => ({ ...v, offset: current.next! }))
              }
            >
              Next page
            </Button>
          </div>
        </>
      )}
    </>
  );
}
