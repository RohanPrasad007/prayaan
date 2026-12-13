'use client';
import { Button } from '@vt/ui/components/button';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, shortDate } from '@/lib/platform';
type Overview = {
  checkedAt: string;
  worker: { lastCompletedAt: string | null; stale: boolean };
  jobs: { pending: number; failed: number };
  outbox: { pending: number; dead_lettered: number };
  cases: { support_open: number; dispute_open: number; incident_open: number };
};
export default function Dashboard() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function refresh() {
    setLoading(true);
    try {
      const result = await platformFetch<{ data: Overview }>('/overview');
      setData(result.data);
      setError('');
    } catch (caught) {
      setData(null);
      setError(
        caught instanceof Error ? caught.message : 'Overview unavailable',
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, []);
  return (
    <>
      <PageHeading
        eyebrow="Live operations"
        title="Platform overview"
        description="A bounded snapshot of current work and worker health. Counts are taken when this page loads."
      />
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {data ? `Checked ${shortDate(data.checkedAt)}` : 'No snapshot yet'}
        </p>
        <Button
          onClick={refresh}
          disabled={loading}
          className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
        >
          Refresh
        </Button>
      </div>
      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel>
          <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Worker heartbeat
          </p>
          <p
            className={`mt-3 text-2xl font-bold ${data && (data.worker.stale || !data.worker.lastCompletedAt || now - Date.parse(data.worker.lastCompletedAt) > 15 * 60000 || now - Date.parse(data.checkedAt) > 2 * 60000) ? 'text-amber-700' : 'text-forest'}`}
          >
            {data
              ? data.worker.stale ||
                !data.worker.lastCompletedAt ||
                now - Date.parse(data.worker.lastCompletedAt) > 15 * 60000
                ? 'Stale'
                : now - Date.parse(data.checkedAt) > 2 * 60000
                  ? 'Snapshot old'
                  : 'Healthy'
              : '—'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Last completed {shortDate(data?.worker.lastCompletedAt)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Integration work
          </p>
          <p className="mt-3 text-3xl font-bold">{data?.jobs.pending ?? '—'}</p>
          <Link
            className="mt-2 block text-xs underline"
            href="/operations?type=JOBS&status=FAILED"
          >
            Pending / retry · {data?.jobs.failed ?? '—'} failed or unavailable
          </Link>
        </Panel>
        <Panel>
          <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Outbox
          </p>
          <p className="mt-3 text-3xl font-bold">
            {data?.outbox.pending ?? '—'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            <Link
              className="underline"
              href="/operations?type=OUTBOX&status=FAILED"
            >
              Unprocessed · {data?.outbox.dead_lettered ?? '—'} dead lettered
            </Link>
          </p>
        </Panel>
        <Panel>
          <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Open cases
          </p>
          <p className="mt-3 text-3xl font-bold">
            {data
              ? data.cases.support_open +
                data.cases.dispute_open +
                data.cases.incident_open
              : '—'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Support, disputes and incidents
          </p>
        </Panel>
      </div>
      <p className="mt-4 text-sm">
        <Link className="underline" href="/review-desk">
          Open review backlog
        </Link>{' '}
        ·{' '}
        <Link className="underline" href="/operations?type=JOBS&status=PENDING">
          Inspect pending work
        </Link>
        . Snapshots age locally; refresh before operational decisions.
      </p>
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <Panel>
          <h2 className="text-lg font-bold">Case queue</h2>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <div>
              <b className="text-2xl">{data?.cases.support_open ?? '—'}</b>
              <p className="mt-1 text-xs text-slate-500">Support</p>
            </div>
            <div>
              <b className="text-2xl">{data?.cases.dispute_open ?? '—'}</b>
              <p className="mt-1 text-xs text-slate-500">Disputes</p>
            </div>
            <div>
              <b className="text-2xl">{data?.cases.incident_open ?? '—'}</b>
              <p className="mt-1 text-xs text-slate-500">Incidents</p>
            </div>
          </div>
          <Link
            href="/cases?status=OPEN"
            className="text-forest mt-6 inline-block text-sm font-bold"
          >
            Open case queue →
          </Link>
        </Panel>
        <Panel>
          <h2 className="text-lg font-bold">Find a record</h2>
          <p className="mt-2 text-sm text-slate-600">
            Look up one business, order or trip by its exact reference or ID.
            Sensitive fields stay out of this view.
          </p>
          <Link
            href="/lookup"
            className="text-forest mt-6 inline-block text-sm font-bold"
          >
            Open lookup →
          </Link>
        </Panel>
      </div>
    </>
  );
}
