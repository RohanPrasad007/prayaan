'use client';
import { useQueueFilters, queueOffset, usePlatformQueue } from '@/lib/queue';
import { Button } from '@vt/ui/components/button';
import { PageHeading, Panel } from '@/components/platform-shell';
import { shortDate } from '@/lib/platform';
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
export default function AuditPage() {
  const [filters, setFilter] = useQueueFilters({ offset: '0' });
  const offset = queueOffset(filters.offset);
  const setOffset = (value: number) => setFilter('offset', String(value));
  const scope = String(offset);
  const queue = usePlatformQueue<Event>(`/audit?offset=${offset}`);
  const { rows, next, error, loading: busy } = queue;
  const loadedScope = scope;
  return (
    <>
      <PageHeading
        eyebrow="Super admin only"
        title="Staff audit"
        description="Privileged access and staff changes, newest first. These records are append-only in the application."
      />
      {error && (
        <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error} <Button onClick={() => queue.reload()}>Retry queue</Button>
        </p>
      )}
      <Panel className="overflow-x-auto">
        <p className="mb-4 text-xs text-slate-500">
          {busy ? 'Loading…' : `${rows.length} events on this page`}
        </p>
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-slate-500 uppercase">
              <th className="pb-3">Time</th>
              <th className="pb-3">Actor</th>
              <th className="pb-3">Action</th>
              <th className="pb-3">Target</th>
              <th className="pb-3">Reason / request</th>
            </tr>
          </thead>
          <tbody>
            {(loadedScope === scope && !error ? rows : []).map((row) => (
              <tr key={row.id} className="border-b align-top last:border-0">
                <td className="py-3">{shortDate(row.created_at)}</td>
                <td className="max-w-40 truncate py-3 font-mono text-xs">
                  {row.actor_user_id}
                </td>
                <td className="py-3 font-semibold">{row.action}</td>
                <td className="max-w-48 py-3 text-xs break-all">
                  {row.target_kind} {row.target_id}
                </td>
                <td className="py-3 text-xs">
                  {row.reason || '—'}
                  <br />
                  <span className="font-mono text-slate-400">
                    {row.request_id}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!busy && !rows.length && !error && (
          <p className="py-8 text-center text-slate-500">
            No audit events yet.
          </p>
        )}
        <div className="mt-5 flex justify-between">
          <Button
            disabled={busy || offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 50))}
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
