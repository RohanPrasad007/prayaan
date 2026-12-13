'use client';
import { NativeSelect } from '@vt/ui/components/native-select';
import { Input } from '@vt/ui/components/input';
import Link from 'next/link';
import { useQueueFilters, queueOffset, usePlatformQueue } from '@/lib/queue';
import { Button } from '@vt/ui/components/button';
import { PageHeading, Panel } from '@/components/platform-shell';
import { shortDate, type CaseRow } from '@/lib/platform';
export default function Cases() {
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
  const queue = usePlatformQueue<CaseRow>(`/cases?${query}`);
  const { rows, next, error, loading: busy } = queue;
  const loadedScope = scope;
  return (
    <>
      <PageHeading
        eyebrow="Support workspace"
        title="Case queue"
        description="Driver support requests, order disputes and trip incidents. Triage notes and assignments are internal only."
      />
      <Panel>
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-sm font-semibold">
            Type
            <NativeSelect
              value={kind}
              onChange={(event) => {
                setKind(event.target.value);
              }}
              className="mt-1 w-full rounded-lg border p-2"
            >
              <option value="">All types</option>
              <option>SUPPORT</option>
              <option>DISPUTE</option>
              <option>INCIDENT</option>
            </NativeSelect>
          </label>
          <label className="text-sm font-semibold">
            Status
            <Input
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
              }}
              placeholder="OPEN"
              className="mt-1 w-full rounded-lg border p-2"
            />
          </label>
          <label className="text-sm font-semibold">
            Business ID
            <Input
              value={businessId}
              onChange={(event) => {
                setBusinessId(event.target.value);
              }}
              placeholder="Exact UUID"
              className="mt-1 w-full rounded-lg border p-2"
            />
          </label>
          <label className="text-sm font-semibold">
            Age
            <NativeSelect
              value={olderThanHours}
              onChange={(event) => {
                setOlderThanHours(event.target.value);
              }}
              className="mt-1 w-full rounded-lg border p-2"
            >
              <option value="">Any age</option>
              <option value="24">Older than 24 hours</option>
              <option value="48">Older than 48 hours</option>
              <option value="72">Older than 72 hours</option>
            </NativeSelect>
          </label>
        </div>
      </Panel>
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error} <Button onClick={() => queue.reload()}>Retry queue</Button>
        </p>
      )}
      <Panel className="mt-5 overflow-x-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold">Cases</h2>
          <span className="text-xs text-slate-500">
            {busy ? 'Loading…' : `${rows.length} on this page`}
          </span>
        </div>
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead>
            <tr className="border-b text-xs tracking-wide text-slate-500 uppercase">
              <th className="pb-3">Type / case</th>
              <th className="pb-3">Business</th>
              <th className="pb-3">Status</th>
              <th className="pb-3">Assigned</th>
              <th className="pb-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {(loadedScope === scope && !error ? rows : []).map((row) => (
              <tr
                key={`${row.kind}-${row.id}`}
                className="border-b last:border-0"
              >
                <td className="py-4">
                  <span className="text-forest text-xs font-bold">
                    {row.kind}
                  </span>
                  <br />
                  <Link
                    className="font-semibold hover:underline"
                    href={`/cases/${row.kind}/${row.id}`}
                  >
                    {row.title}
                  </Link>
                </td>
                <td>{row.business_ref || row.business_id}</td>
                <td>{row.status}</td>
                <td className="max-w-32 truncate">
                  {row.assigned_to || 'Unassigned'}
                </td>
                <td>{shortDate(row.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!busy && !rows.length && !error && (
          <p className="py-8 text-center text-slate-500">
            No cases match these filters.
          </p>
        )}
        <div className="mt-5 flex justify-between">
          <Button
            disabled={busy || offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 25))}
            className="rounded-lg border px-4 py-2 disabled:opacity-40"
          >
            Previous
          </Button>
          <Button
            disabled={busy || loadedScope !== scope || !!error || next === null}
            onClick={() => setOffset(next!)}
            className="rounded-lg border px-4 py-2 disabled:opacity-40"
          >
            Next
          </Button>
        </div>
      </Panel>
    </>
  );
}
