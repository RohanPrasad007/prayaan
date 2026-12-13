'use client';
import { Input } from '@vt/ui/components/input';
import { NativeSelect } from '@vt/ui/components/native-select';
import { Button } from '@vt/ui/components/button';
import Link from 'next/link';
import { useQueueFilters } from '@/lib/queue';
import { useState } from 'react';
import { PageHeading, Panel } from '@/components/platform-shell';
import { platformFetch, shortDate } from '@/lib/platform';
type Lookup = {
  type: string;
  record: Record<string, string | null>;
  timeline: { kind: string; created_at: string }[];
};
export default function LookupPage() {
  const [query, setQuery] = useQueueFilters({ type: 'business', ref: '' });
  const type = query.type,
    ref = query.ref;
  const setType = (value: string) => {
    setResult(null);
    setQuery('type', value);
  };
  const setRef = (value: string) => {
    setResult(null);
    setQuery('ref', value);
  };
  const [result, setResult] = useState<Lookup | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function search(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    setError('');
    try {
      const found = await platformFetch<{ data: Lookup }>(
        `/lookup?type=${encodeURIComponent(type)}&ref=${encodeURIComponent(ref.trim())}`,
      );
      setResult(found.data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Lookup failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="Exact-reference search"
        title="Record lookup"
        description="Find one business, order or trip by exact public reference or ID. This screen omits contacts, banking, documents and private media."
      />
      <Panel>
        <form
          onSubmit={search}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <label className="text-sm font-semibold sm:w-44">
            Record type
            <NativeSelect
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="mt-2 w-full rounded-lg border p-3"
            >
              <option value="business">Business</option>
              <option value="order">Order</option>
              <option value="trip">Trip</option>
            </NativeSelect>
          </label>
          <label className="flex-1 text-sm font-semibold">
            Exact reference or ID
            <Input
              value={ref}
              onChange={(event) => setRef(event.target.value)}
              minLength={3}
              required
              className="mt-2 w-full rounded-lg border p-3"
              placeholder="VT-… or UUID"
            />
          </label>
          <Button
            disabled={busy}
            className="bg-forest rounded-lg px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Searching…' : 'Search'}
          </Button>
        </form>
      </Panel>
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {result && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Panel>
            <h2 className="text-lg font-bold capitalize">
              {result.type} summary
            </h2>
            <Link
              className="mt-3 inline-block underline"
              href={`/records/${result.type}/${result.record.id}`}
            >
              Open linked workspace
            </Link>
            <dl className="mt-4 divide-y text-sm">
              {Object.entries(result.record).map(([key, value]) => (
                <div
                  key={key}
                  className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr]"
                >
                  <dt className="font-semibold text-slate-500">
                    {key.replaceAll('_', ' ')}
                  </dt>
                  <dd className="break-all">
                    {key.endsWith('_at') ? shortDate(value) : (value ?? '—')}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel>
            <h2 className="text-lg font-bold">Timeline</h2>
            {result.timeline.length ? (
              <ol className="mt-4 space-y-3">
                {result.timeline.map((event, index) => (
                  <li
                    key={index}
                    className="rounded-lg bg-slate-50 p-3 text-sm"
                  >
                    <b>{event.kind}</b>
                    <span className="ml-2 text-slate-500">
                      {shortDate(event.created_at)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                No timeline events available for this record.
              </p>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
