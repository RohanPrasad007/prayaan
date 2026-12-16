'use client';
import { NativeSelect } from '@vt/ui/components/native-select';
import { Textarea } from '@vt/ui/components/textarea';
import { Input } from '@vt/ui/components/input';
import { Button } from '@vt/ui/components/button';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeading,
  Panel,
  usePlatformStaff,
} from '@/components/platform-shell';
import { isDefinitiveReviewError } from '@/lib/document-reviews';
import { safePlatformWrite } from '@/lib/safe-write';
import { platformFetch, PlatformError, type CaseDetail } from '@/lib/platform';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';
import { isCaseKind, isCaseState } from '@/i18n/cases';
function caseDiagnosticCode(caught: unknown) {
  return caught instanceof PlatformError &&
    caught.code &&
    /^[A-Z][A-Z0-9_]{1,79}$/.test(caught.code)
    ? caught.code
    : '';
}
export default function CasePage() {
  const { t, language } = useVtNamespace('vtAdminCases');
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(indianLocales[language], {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }),
    [language],
  );
  const formatDate = (value: string) =>
    Number.isFinite(Date.parse(value))
      ? dateFormatter.format(new Date(value))
      : value;
  const stateLabel = (value: string) =>
    isCaseState(value) ? t(`states.${value}`) : t('unknown', { code: value });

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
  const [error, setError] = useState<{
    kind: 'load' | 'directory' | 'earlier' | 'triage';
    code?: string;
  } | null>(null);
  const [message, setMessage] = useState<'ASSIGN' | 'STATE' | 'NOTE' | null>(
    null,
  );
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
      setError(null);
    } catch (caught) {
      setRecord(null);
      setError({ kind: 'load', code: caseDiagnosticCode(caught) });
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
      .catch(() => setError({ kind: 'directory' }));
  }, []);
  async function triage(action: 'ASSIGN' | 'NOTE' | 'STATE') {
    if (uncertain && pendingAction !== action) {
      setError({ kind: 'earlier' });
      return;
    }
    setPendingAction(action);
    setBusy(true);
    setMessage(null);
    setError(null);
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
      setMessage(action);
      setBody('');
      setReason('');
      await load();
    } catch (caught) {
      setUncertain(!isDefinitiveReviewError(caught));
      setError({ kind: 'triage', code: caseDiagnosticCode(caught) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div lang={indianLocales[language]}>
      <Link
        href="/cases"
        className="text-forest mb-5 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
      >
        {t('back')}
      </Link>
      <PageHeading
        eyebrow={
          isCaseKind(params.kind) ? t(`kinds.${params.kind}`) : params.kind
        }
        title={record?.title || t('detail')}
        description={t('detailHelp')}
      />
      {uncertain && (
        <p role="alert" className="mb-4">
          {t('uncertain')}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
          {t(`errors.${error.kind}`)}{' '}
          {error.code && <span className="font-mono">{error.code}</span>}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="text-forest mb-5 rounded-lg bg-emerald-50 p-4"
        >
          {t(`saved.${message}`)}
        </p>
      )}
      {!record && !error && <p role="status">{t('loading')}</p>}
      {record && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)]">
          <div className="min-w-0 space-y-5">
            <Panel className="min-w-0">
              <h2 className="mb-4 text-lg font-bold">{t('customerReport')}</h2>
              <div className="text-forest flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-full bg-emerald-50 px-3 py-1">
                  {stateLabel(record.status)}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                  {record.category}
                </span>
              </div>
              <p className="mt-4 text-sm text-slate-600">{t('evidenceHelp')}</p>
              <p className="mt-5 rounded-xl bg-slate-50 p-4 leading-7 break-words whitespace-pre-wrap">
                {record.description}
              </p>
              <dl className="mt-6 grid gap-3 border-t pt-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">{t('business')}</dt>
                  <dd>
                    <Link
                      href={`/records/business/${record.business_id}`}
                      className="underline"
                    >
                      {t('linkedBusiness')}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">{t('created')}</dt>
                  <dd>{formatDate(record.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">{t('caseId')}</dt>
                  <dd className="font-mono text-xs break-all">{record.id}</dd>
                </div>
                {record.trip_id && (
                  <div>
                    <dt className="text-slate-500">{t('tripId')}</dt>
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
                    <dt className="text-slate-500">{t('orderId')}</dt>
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
              <h2 className="text-lg font-bold">{t('notes')}</h2>
              <p className="mt-2 text-sm text-slate-600">{t('noteBoundary')}</p>
              <div className="mt-4 space-y-3">
                {record.notes.length ? (
                  record.notes.map((note) => (
                    <article
                      key={note.id}
                      className="rounded-xl bg-slate-50 p-4"
                    >
                      <p className="text-sm break-words whitespace-pre-wrap">
                        {note.body}
                      </p>
                      <p className="mt-3 text-xs break-words text-slate-500">
                        {note.created_by} · {formatDate(note.created_at)}
                      </p>
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">{t('noNotes')}</p>
                )}
              </div>
            </Panel>
          </div>
          <div className="min-w-0 xl:sticky xl:top-4">
            <Panel className="border-emerald-200 [&_[data-slot=native-select-wrapper]]:w-full [&_select]:min-h-11 [&_select]:pr-9">
              <h2 className="text-lg font-bold">{t('triage')}</h2>
              <p className="mt-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
                {t('internalHelp', {
                  state: stateLabel(record.internalState || 'OPEN'),
                })}
              </p>
              <label className="mt-4 block">
                {t('workState')}
                <NativeSelect
                  aria-label={t('workState')}
                  disabled={busy || uncertain}
                  className="mt-2 w-full rounded border p-2"
                  value={internalState}
                  onChange={(e) => setInternalState(e.target.value)}
                >
                  {(
                    [
                      'OPEN',
                      'ACKNOWLEDGED',
                      'ESCALATED',
                      'CLOSED_INTERNAL',
                    ] as const
                  ).map((v) => (
                    <option key={v} value={v}>
                      {t(`states.${v}`)}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <Button
                disabled={busy || reason.trim().length < 5}
                className="bg-forest mt-3 min-h-11 rounded border p-2 text-white"
                onClick={() => {
                  void triage('STATE');
                }}
              >
                {t('saveState')}
              </Button>
              <label className="mt-5 block text-sm font-semibold">
                {t('assign')}
                <NativeSelect
                  aria-label={t('assign')}
                  disabled={busy || uncertain}
                  value={assignee}
                  onChange={(event) => setAssignee(event.target.value)}
                  className="mt-2 w-full rounded-lg border p-3"
                >
                  <option value="">{t('unassigned')}</option>
                  {assignees.map((person) => (
                    <option value={person.user_id} key={person.user_id}>
                      {person.display_name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="mt-5 block text-sm font-semibold">
                {t('note')}
                <Textarea
                  disabled={busy || uncertain}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={4}
                  className="mt-2 w-full rounded-lg border p-3"
                  placeholder={t('noteHint')}
                />
              </label>
              <label className="mt-5 block text-sm font-semibold">
                {t('reason')}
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
                  className="bg-forest min-h-11 rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  {t('saveAssignment')}
                </Button>
                <Button
                  disabled={
                    busy || reason.trim().length < 5 || body.trim().length < 2
                  }
                  onClick={() => triage('NOTE')}
                  className="min-h-11 rounded-lg border px-4 py-2 text-sm font-bold disabled:opacity-50"
                  variant="outline"
                >
                  {t('addNote')}
                </Button>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
