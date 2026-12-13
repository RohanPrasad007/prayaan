'use client';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@vt/ui/components/button';
import { PageHeading, Panel } from '@/components/platform-shell';
import { usePlatformRecord } from '@/lib/record';
import { readable, type WorkspaceRow } from '@/components/workspace-queue';
interface Workspace {
  record: WorkspaceRow;
  businesses: WorkspaceRow[];
  orders: WorkspaceRow[];
  consignments: WorkspaceRow[];
  trips: WorkspaceRow[];
  bank: WorkspaceRow[];
  cases: WorkspaceRow[];
  timeline?: WorkspaceRow[];
  bounded: true;
  settlementVerified: false;
}
export default function RecordPage() {
  const { type, id } = useParams<{ type: string; id: string }>(),
    result = usePlatformRecord<Workspace>(`/records/${type}/${id}`),
    data = result.data;
  return (
    <>
      <PageHeading
        eyebrow="Linked operational context"
        title={String(data?.record.public_ref ?? 'Record workspace')}
        description="Read-only, bounded operational context. Party bank confirmations are not independently verified settlement."
      />
      <Link href="/records" className="underline">
        Find another record
      </Link>
      <Button variant="outline" onClick={result.reload}>
        Refresh record
      </Button>
      {result.error && <p role="alert">{result.error}</p>}
      {result.loading && <p role="status">Loading linked records…</p>}
      {data && (
        <>
          <Panel className="my-4">
            <dl className="grid gap-3 sm:grid-cols-2">
              {Object.entries(data.record).map(([key, value]) => (
                <div key={key}>
                  <dt className="text-muted-foreground">{readable(key)}</dt>
                  <dd className="break-all">{readable(value)}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel className="my-4">
            <h2 className="font-bold">Recent trip events</h2>
            {data.timeline?.length ? (
              data.timeline.map((event, index) => (
                <p className="mt-2 text-sm" key={index}>
                  {readable(event.kind)} · {readable(event.created_at)}
                </p>
              ))
            ) : (
              <p>No linked trip events.</p>
            )}
          </Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            {(
              [
                'businesses',
                'orders',
                'consignments',
                'trips',
                'cases',
                'bank',
              ] as const
            ).map((group) => (
              <Panel key={group}>
                <h2 className="font-bold">{readable(group)}</h2>
                <p className="text-muted-foreground text-xs">
                  Bounded to 30 linked records; refine search for more.
                </p>
                {!data[group].length && (
                  <p className="mt-3">No linked records.</p>
                )}
                {data[group].map((row) => {
                  const childType = {
                    businesses: 'business',
                    orders: 'order',
                    consignments: 'consignment',
                    trips: 'trip',
                    cases: 'case',
                    bank: 'bank',
                  }[group];
                  return (
                    <article
                      key={String(row.id)}
                      className="mt-4 rounded border p-3"
                    >
                      {group === 'cases' ? (
                        <Link
                          className="underline"
                          href={`/cases/${row.kind}/${row.id}`}
                        >
                          {String(row.title ?? row.kind)}
                        </Link>
                      ) : group !== 'bank' ? (
                        <Link
                          className="underline"
                          href={`/records/${childType}/${row.id}`}
                        >
                          {String(row.name ?? row.public_ref)}
                        </Link>
                      ) : (
                        <p>
                          {String(row.payment_reference)} ·{' '}
                          {String(row.purpose)}
                        </p>
                      )}
                      <p>
                        {readable(row.status)}{' '}
                        {row.amount_minor ? `· ${row.amount_minor} paise` : ''}
                      </p>
                    </article>
                  );
                })}
              </Panel>
            ))}
          </div>
        </>
      )}
    </>
  );
}
