'use client';
import Link from 'next/link';
import { Button } from '@vt/ui/components/button';
import { Input } from '@vt/ui/components/input';
import { Badge } from '@vt/ui/components/badge';
import { NativeSelect } from '@vt/ui/components/native-select';
import { PageHeading, Panel } from './platform-shell';
import { useQueueFilters, usePlatformQueue, queueOffset } from '@/lib/queue';
export type WorkspaceRow = Record<string, unknown>;
export const readable = (value: unknown) =>
  value === null || value === undefined
    ? '—'
    : String(value).replaceAll('_', ' ');
export function WorkspaceQueue({
  kind,
}: {
  kind: 'eway' | 'ratings' | 'operations' | 'records';
}) {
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
  const title = {
    eway: 'Party e-way review',
    ratings: 'Rating moderation',
    operations: 'Operations work queue',
    records: 'Operational records',
  }[kind];
  const states =
    kind === 'eway'
      ? ['NEEDS_REVIEW', 'REJECTED', 'EXPIRED', 'ALL']
      : kind === 'ratings'
        ? ['PUBLISHED', 'HIDDEN', 'ALL']
        : ['FAILED', 'PENDING', 'ALL'];
  const href = (row: WorkspaceRow) =>
    kind === 'eway'
      ? `/review-desk/eway/${row.id}`
      : kind === 'ratings'
        ? `/review-desk/ratings/${row.id}`
        : kind === 'records'
          ? `/records/${filter.type}/${row.id}`
          : null;
  return (
    <>
      <PageHeading
        eyebrow="Admin workspace"
        title={title}
        description={
          kind === 'eway'
            ? 'Review party-supplied evidence manually. VT does not issue or officially authenticate government bills.'
            : kind === 'ratings'
              ? 'Versioned moderation with reasons and private revision history.'
              : kind === 'operations'
                ? 'Bounded job/outbox metadata only. No raw provider payloads, bulk retries or fabricated delivery guarantees.'
                : 'Search human references or business names, then follow linked business, order, cargo and trip context.'
        }
      />
      <Panel>
        <div className="flex flex-wrap items-end gap-3">
          {kind === 'records' ? (
            <>
              <label className="space-y-2">
                Record type
                <NativeSelect
                  aria-label="Record type"
                  value={filter.type}
                  onChange={(e) => set('type', e.target.value)}
                >
                  {['business', 'order', 'consignment', 'trip'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </NativeSelect>
              </label>
              <label className="space-y-2">
                Reference or business name
                <Input
                  value={filter.q}
                  onChange={(e) => set('q', e.target.value)}
                  placeholder="At least two characters"
                  maxLength={100}
                />
              </label>
            </>
          ) : (
            <label className="space-y-2">
              Status
              <NativeSelect
                aria-label="Status"
                value={filter.status}
                onChange={(e) => set('status', e.target.value)}
              >
                {states.map((x) => (
                  <option key={x} value={x}>
                    {readable(x)}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          {kind === 'operations' && (
            <label>
              Work type
              <NativeSelect
                aria-label="Work type"
                value={filter.type}
                onChange={(e) => set('type', e.target.value)}
              >
                <option>JOBS</option>
                <option>OUTBOX</option>
              </NativeSelect>
            </label>
          )}
          <Button
            variant="outline"
            onClick={queue.reload}
            disabled={queue.loading}
          >
            Refresh queue
          </Button>
        </div>
      </Panel>
      {queue.error && (
        <p className="my-4 text-red-700" role="alert">
          {queue.error} Previous-scope results are hidden.
        </p>
      )}
      {queue.loading && (
        <p className="my-5" role="status">
          Loading current queue…
        </p>
      )}
      {!queue.loading && !queue.error && !queue.rows.length && (
        <p className="my-5">
          {kind === 'records' && filter.q.length < 2
            ? 'Enter a reference or business name to search.'
            : 'No records match these filters.'}
        </p>
      )}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {queue.rows.map((row) => (
          <Panel key={String(row.id)}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold">
                {href(row) ? (
                  <Link className="underline" href={href(row)!}>
                    {readable(
                      row.consignment_ref ??
                        row.public_ref ??
                        row.subject_name ??
                        row.kind ??
                        row.job_status ??
                        row.status,
                    )}
                  </Link>
                ) : (
                  readable(row.kind ?? row.related_resource_type ?? 'Work item')
                )}
              </h2>
              <Badge variant="outline">{readable(row.status)}</Badge>
            </div>
            <dl className="mt-4 grid gap-2 text-sm">
              {Object.entries(row)
                .filter(([key]) => !['comment', 'id', 'status'].includes(key))
                .map(([key, value]) => (
                  <div
                    key={key}
                    className="flex flex-wrap justify-between gap-2"
                  >
                    <dt className="text-muted-foreground">{readable(key)}</dt>
                    <dd className="max-w-full break-all">{readable(value)}</dd>
                  </div>
                ))}
            </dl>
            {row.comment ? (
              <p className="mt-4 text-sm whitespace-pre-wrap">
                {String(row.comment)}
              </p>
            ) : null}
            {kind === 'operations' &&
            row.related_resource_id &&
            ['ORDER', 'CONSIGNMENT', 'TRIP', 'BUSINESS'].includes(
              String(row.related_resource_type).toUpperCase(),
            ) ? (
              <Link
                className="mt-3 inline-block underline"
                href={`/records/${String(row.related_resource_type).toLowerCase()}/${row.related_resource_id}`}
              >
                Open affected record
              </Link>
            ) : null}
          </Panel>
        ))}
      </div>
      <div className="mt-5 flex justify-between">
        <Button
          variant="outline"
          disabled={queue.loading || offset === 0}
          onClick={() => set('offset', String(Math.max(0, offset - 25)))}
        >
          Previous page
        </Button>
        <Button
          disabled={queue.loading || !!queue.error || queue.next === null}
          onClick={() => set('offset', String(queue.next))}
        >
          Next page
        </Button>
      </div>
    </>
  );
}
