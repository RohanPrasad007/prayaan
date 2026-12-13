'use client';
import { NativeSelect } from '@vt/ui/components/native-select';
import { Textarea } from '@vt/ui/components/textarea';
import { Input } from '@vt/ui/components/input';
import { Button } from '@vt/ui/components/button';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  PageHeading,
  Panel,
  usePlatformStaff,
} from '@/components/platform-shell';
import { isDefinitiveReviewError } from '@/lib/document-reviews';
import { safePlatformWrite } from '@/lib/safe-write';
import { platformFetch, shortDate, type CaseDetail } from '@/lib/platform';
export default function CasePage() {
  const actor = usePlatformStaff().userId;
  const [pendingAction, setPendingAction] = useState<
    'ASSIGN' | 'NOTE' | 'STATE' | null
  >(null);
  const [internalState, setInternalState] = useState('ACKNOWLEDGED');
  const params = useParams<{ kind: string; id: string }>();
  const [storedRecord, setRecord] = useState<CaseDetail | null>(null);
  const scope = `${params.kind}:${params.id}`;
  const [recordScope, setRecordScope] = useState('');
  const record = recordScope === scope ? storedRecord : null;
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [assignee, setAssignee] = useState('');
  const [assignees, setAssignees] = useState<
    { user_id: string; display_name: string }[]
  >([]);
  const [body, setBody] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const load = useCallback(async () => {
    try {
      const result = await platformFetch<{ data: CaseDetail }>(
        `/cases/${params.kind}/${params.id}`,
      );
      setRecordScope(`${params.kind}:${params.id}`);
      setRecord(result.data);
      setAssignee(result.data.assignedTo || '');
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Case unavailable');
    }
  }, [params.kind, params.id]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  useEffect(() => {
    void platformFetch<{ data: { user_id: string; display_name: string }[] }>(
      '/assignees',
    )
      .then(({ data }) => setAssignees(data))
      .catch(() =>
        setError(
          'Staff directory unavailable; assignment is temporarily disabled.',
        ),
      );
  }, []);
  async function triage(action: 'ASSIGN' | 'NOTE' | 'STATE') {
    if (uncertain && pendingAction !== action) {
      setError('Retry the earlier unchanged action first.');
      return;
    }
    setPendingAction(action);
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await safePlatformWrite(
        actor,
        `/cases/${params.kind}/${params.id}/triage`,
        action === 'ASSIGN'
          ? { action, assignedTo: assignee.trim() || null, reason }
          : action === 'STATE'
            ? { action, state: internalState, reason }
            : { action, body, reason },
      );
      setUncertain(false);
      setPendingAction(null);
      setMessage(
        action === 'ASSIGN'
          ? 'Assignment saved'
          : action === 'STATE'
            ? 'Internal triage state saved; customer outcome unchanged'
            : 'Internal note added',
      );
      setBody('');
      setReason('');
      await load();
    } catch (caught) {
      setUncertain(!isDefinitiveReviewError(caught));
      setError(caught instanceof Error ? caught.message : 'Triage failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link
        href="/cases"
        className="text-forest mb-5 inline-block text-sm font-semibold"
      >
        ← Case queue
      </Link>
      <PageHeading
        eyebrow={params.kind}
        title={record?.title || 'Case detail'}
        description="Internal triage does not change the customer-facing case outcome."
      />
      {uncertain && (
        <p role="alert" className="mb-4">
          The earlier write has an unknown outcome. Keep its exact values and
          retry that action; do not create another operation. Only an opaque
          key/hash is stored.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="text-forest mb-5 rounded-lg bg-emerald-50 p-4"
        >
          {message}
        </p>
      )}
      {record && (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-5">
            <Panel>
              <div className="text-forest flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-full bg-emerald-50 px-3 py-1">
                  {record.status}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                  {record.category}
                </span>
              </div>
              <p className="mt-5 leading-7 whitespace-pre-wrap">
                {record.description}
              </p>
              <dl className="mt-6 grid gap-3 border-t pt-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Business</dt>
                  <dd>
                    <Link
                      href={`/records/business/${record.business_id}`}
                      className="underline"
                    >
                      Open linked business
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Created</dt>
                  <dd>{shortDate(record.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Case ID</dt>
                  <dd className="font-mono text-xs break-all">{record.id}</dd>
                </div>
                {record.trip_id && (
                  <div>
                    <dt className="text-slate-500">Trip ID</dt>
                    <dd className="font-mono text-xs break-all">
                      <Link
                        className="underline"
                        href={`/records/trip/${record.trip_id}`}
                      >
                        {record.trip_id}
                      </Link>
                    </dd>
                  </div>
                )}
                {record.order_id && (
                  <div>
                    <dt className="text-slate-500">Order ID</dt>
                    <dd className="font-mono text-xs break-all">
                      <Link
                        className="underline"
                        href={`/records/order/${record.order_id}`}
                      >
                        {record.order_id}
                      </Link>
                    </dd>
                  </div>
                )}
              </dl>
            </Panel>
            <Panel>
              <h2 className="text-lg font-bold">Internal notes</h2>
              <div className="mt-4 space-y-3">
                {record.notes.length ? (
                  record.notes.map((note) => (
                    <article
                      key={note.id}
                      className="rounded-xl bg-slate-50 p-4"
                    >
                      <p className="text-sm whitespace-pre-wrap">{note.body}</p>
                      <p className="mt-3 text-xs text-slate-500">
                        {note.created_by} · {shortDate(note.created_at)}
                      </p>
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No notes yet.</p>
                )}
              </div>
            </Panel>
          </div>
          <div>
            <Panel>
              <h2 className="text-lg font-bold">Triage</h2>
              <p className="mt-2 text-sm">
                Internal state: {record.internalState || 'OPEN'}. This does not
                resolve the customer&apos;s case, confirm bank credit or promise
                emergency help.
              </p>
              <label className="mt-4 block">
                Internal work state
                <NativeSelect
                  disabled={busy || uncertain}
                  className="mt-2 w-full rounded border p-2"
                  value={internalState}
                  onChange={(e) => setInternalState(e.target.value)}
                >
                  {['OPEN', 'ACKNOWLEDGED', 'ESCALATED', 'CLOSED_INTERNAL'].map(
                    (v) => (
                      <option key={v}>{v}</option>
                    ),
                  )}
                </NativeSelect>
              </label>
              <Button
                disabled={busy || reason.trim().length < 5}
                className="mt-3 rounded border p-2"
                onClick={() => {
                  void triage('STATE');
                }}
              >
                Save internal state
              </Button>
              <label className="mt-5 block text-sm font-semibold">
                Assign to active staff
                <NativeSelect
                  disabled={busy || uncertain}
                  value={assignee}
                  onChange={(event) => setAssignee(event.target.value)}
                  className="mt-2 w-full rounded-lg border p-3"
                >
                  <option value="">Unassigned</option>
                  {assignees.map((person) => (
                    <option value={person.user_id} key={person.user_id}>
                      {person.display_name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="mt-5 block text-sm font-semibold">
                Internal note
                <Textarea
                  disabled={busy || uncertain}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={4}
                  className="mt-2 w-full rounded-lg border p-3"
                  placeholder="Context for the next operator"
                />
              </label>
              <label className="mt-5 block text-sm font-semibold">
                Reason for this change
                <Input
                  disabled={busy || uncertain}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="mt-2 w-full rounded-lg border p-3"
                  required
                  minLength={5}
                />
              </label>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  disabled={busy || reason.trim().length < 5}
                  onClick={() => triage('ASSIGN')}
                  className="bg-forest rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  Save assignment
                </Button>
                <Button
                  disabled={
                    busy || reason.trim().length < 5 || body.trim().length < 2
                  }
                  onClick={() => triage('NOTE')}
                  className="rounded-lg border px-4 py-2 text-sm font-bold disabled:opacity-50"
                >
                  Add note
                </Button>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
