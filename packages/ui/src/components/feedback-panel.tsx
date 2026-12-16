'use client';
import { useEffect, useRef, useState } from 'react';
import type {
  FeedbackDetail,
  FeedbackPage,
  FeedbackCategory,
  FeedbackStatus,
} from '@vt/api-contract';
import { feedbackCopy, feedbackFailure } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';

export type FeedbackRequest = <T>(path: string, body?: object) => Promise<T>;
type Props = {
  request: FeedbackRequest;
  businessId?: string;
  admin?: boolean;
  contextPath?: string;
};
const categories = ['BUG', 'SUGGESTION', 'GENERAL'] as const;
const feedbackReference = (id: string) => `FDB-${id.slice(0, 8)}`;
const statuses = [
  'NEW',
  'IN_PROGRESS',
  'AWAITING_RESPONSE',
  'RESOLVED',
] as const;
const inputClass =
  'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-green-700';
const buttonClass =
  'min-h-11 rounded-lg border border-green-800 bg-green-800 px-4 py-2 font-semibold text-white disabled:opacity-50';
const panelClass =
  'space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
export function FeedbackPanel({
  request,
  businessId,
  admin = false,
  contextPath = '',
}: Props) {
  const { language } = useOptionalVtLanguage(),
    t = feedbackCopy(language);
  const [page, setPage] = useState<FeedbackPage>({
    items: [],
    nextOffset: null,
  });
  const [detail, setDetail] = useState<FeedbackDetail | null>(null),
    [selected, setSelected] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>('BUG'),
    [subject, setSubject] = useState(''),
    [description, setDescription] = useState(''),
    [reference, setReference] = useState('');
  const [source, setSource] = useState(''),
    [filter, setFilter] = useState(''),
    [categoryFilter, setCategoryFilter] = useState(''),
    [since, setSince] = useState('');
  const [offset, setOffset] = useState(0),
    [refresh, setRefresh] = useState(0),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [staff, setStaff] = useState<{ user_id: string; label: string }[]>([]);
  const live = useRef(true),
    lock = useRef(false),
    createAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const endpoint = admin ? '/platform/feedback' : '/feedback';
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ offset: String(offset), limit: '25' });
    if (businessId) params.set('businessId', businessId);
    if (source) params.set('source', source);
    if (filter) params.set('status', filter);
    if (categoryFilter) params.set('category', categoryFilter);
    if (since)
      params.set('since', new Date(`${since}T00:00:00+05:30`).toISOString());
    void Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setError('');
      return request<FeedbackPage>(`${endpoint}?${params}`)
        .then((value) => {
          if (active) setPage(value);
        })
        .catch(() => {
          if (active) setError(t.failed);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [
    request,
    endpoint,
    businessId,
    source,
    filter,
    categoryFilter,
    since,
    offset,
    refresh,
    t.failed,
  ]);
  useEffect(() => {
    if (!admin) return;
    let active = true;
    request<{ user_id: string; display_name: string }[]>('/platform/assignees')
      .then((rows) => {
        if (active)
          setStaff(
            rows.map((row) => ({
              user_id: row.user_id,
              label: row.display_name,
            })),
          );
      })
      .catch(() => {
        if (active) setError(t.failed);
      });
    return () => {
      active = false;
    };
  }, [admin, request, t.failed]);
  useEffect(() => {
    let active = true;
    if (selected)
      request<FeedbackDetail>(`${endpoint}/${selected}`)
        .then((value) => {
          if (active) setDetail(value);
        })
        .catch(() => {
          if (active) setError(t.failed);
        });
    return () => {
      active = false;
    };
  }, [selected, endpoint, request, refresh, t.failed]);
  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current) return;
    if (subject.trim().length < 5 || description.trim().length < 10) {
      setError(t.required);
      return;
    }
    const payload = {
      ...(businessId ? { businessId } : {}),
      category,
      subject: subject.trim(),
      description: description.trim(),
      reference: reference.trim(),
      contextPath,
    };
    const fingerprint = JSON.stringify(payload);
    if (createAttempt.current?.fingerprint !== fingerprint)
      createAttempt.current = { fingerprint, key: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await request<FeedbackDetail>(endpoint, {
        ...payload,
        clientRequestId: createAttempt.current.key,
      });
      if (!live.current) return;
      setSubject('');
      setDescription('');
      setReference('');
      createAttempt.current = null;
      setDetail(result);
      setSelected(result.record.id);
      setOffset(0);
      setRefresh((n) => n + 1);
      setNotice(t.saved);
    } catch (error) {
      if (live.current) setError(feedbackFailure(language, error));
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-green-950">
          {admin ? t.inbox : t.title}
        </h1>
        <p className="mt-2 text-slate-600">{admin ? t.adminIntro : t.intro}</p>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-green-900">
          {notice}
        </p>
      )}
      {!admin && (
        <details className={panelClass} open>
          <summary className="cursor-pointer font-semibold text-green-900">
            {t.new}
          </summary>
          <form onSubmit={create} className="space-y-4">
            <fieldset disabled={busy} className="space-y-4">
              <label className="block">
                {t.category}
                <select
                  className={inputClass}
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as FeedbackCategory)
                  }
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {t[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                {t.subject}
                <input
                  className={inputClass}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  minLength={5}
                  maxLength={160}
                  required
                />
              </label>
              <label className="block">
                {t.description}
                <textarea
                  className={inputClass}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  minLength={10}
                  maxLength={4000}
                  required
                />
              </label>
              <label className="block">
                {t.reference}
                <input
                  className={inputClass}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  maxLength={160}
                />
              </label>
              <p className="text-sm text-slate-600">{t.urgent}</p>
              <button className={buttonClass} disabled={busy}>
                {busy ? t.sending : t.send}
              </button>
            </fieldset>
          </form>
        </details>
      )}
      {admin && (
        <div className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-4">
          <label>
            {t.source}
            <select
              className={inputClass}
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t.all}</option>
              {(['vendor', 'fleet', 'driver'] as const).map((s) => (
                <option key={s} value={s}>
                  {t[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.status}
            <select
              className={inputClass}
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t.all}</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {t[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.category}
            <select
              className={inputClass}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t.all}</option>
              {categories.map((s) => (
                <option key={s} value={s}>
                  {t[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.after}
            <input
              type="date"
              className={inputClass}
              value={since}
              onChange={(e) => {
                setSince(e.target.value);
                setOffset(0);
              }}
            />
          </label>
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(240px,1fr)_2fr]">
        <section
          className={panelClass}
          aria-label={admin ? t.inbox : t.history}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">{admin ? t.inbox : t.history}</h2>
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => setRefresh((n) => n + 1)}
              disabled={loading || busy}
            >
              {t.refresh}
            </button>
          </div>
          {loading ? (
            <p role="status">{t.loading}</p>
          ) : page.items.length === 0 ? (
            <p>{t.empty}</p>
          ) : (
            page.items.map((row) => (
              <button
                type="button"
                key={row.id}
                disabled={busy}
                aria-pressed={selected === row.id}
                onClick={() => {
                  if (selected !== row.id) setDetail(null);
                  setSelected(row.id);
                  setError('');
                }}
                className="w-full space-y-2 rounded-xl border p-4 text-left aria-pressed:border-green-800 aria-pressed:bg-green-50"
              >
                <span className="block font-semibold break-words">
                  {row.subject}
                </span>
                <span className="block text-sm text-slate-600">
                  {admin && row.status === 'AWAITING_RESPONSE'
                    ? t.waitingUser
                    : t[row.status]}{' '}
                  · {t[row.source]} · {t[row.category]}
                </span>
                {admin && (
                  <span className="block text-sm break-words text-slate-600">
                    {row.reporter_name}
                    {row.business_name ? ` · ${row.business_name}` : ''}
                  </span>
                )}
                <span className="block text-xs text-slate-500">
                  {feedbackReference(row.id)} ·{' '}
                  {new Date(row.created_at).toLocaleDateString()}
                </span>
              </button>
            ))
          )}
          <div className="flex gap-3">
            {offset > 0 && (
              <button
                type="button"
                className="min-h-11 underline"
                onClick={() => setOffset(0)}
                disabled={loading}
              >
                {t.back}
              </button>
            )}
            {page.nextOffset !== null && (
              <button
                type="button"
                className="min-h-11 underline"
                disabled={loading}
                onClick={() => setOffset(page.nextOffset!)}
              >
                {t.more}
              </button>
            )}
          </div>
        </section>
        {detail ? (
          <FeedbackConversation
            key={detail.record.id}
            detail={detail}
            admin={admin}
            staff={staff}
            request={request}
            endpoint={endpoint}
            onSaved={(value) => {
              setDetail(value);
              setRefresh((n) => n + 1);
              setNotice(t.updated);
            }}
            onError={(error) => setError(feedbackFailure(language, error))}
          />
        ) : (
          <section className={panelClass}>
            <p>{selected ? t.loading : t.choose}</p>
          </section>
        )}
      </div>
    </div>
  );
}
function FeedbackConversation({
  detail,
  admin,
  staff,
  request,
  endpoint,
  onSaved,
  onError,
}: {
  detail: FeedbackDetail;
  admin: boolean;
  staff: { user_id: string; label: string }[];
  request: FeedbackRequest;
  endpoint: string;
  onSaved: (value: FeedbackDetail) => void;
  onError: (error: unknown) => void;
}) {
  const { language } = useOptionalVtLanguage(),
    t = feedbackCopy(language),
    { record, events } = detail;
  const [body, setBody] = useState(''),
    [internal, setInternal] = useState(false),
    [status, setStatus] = useState<FeedbackStatus | ''>(''),
    [assignedTo, setAssignedTo] = useState<string | undefined>(undefined),
    [busy, setBusy] = useState(false);
  const live = useRef(true),
    lock = useRef(false),
    attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current) return;
    const payload = {
      expectedVersion: record.version,
      ...(body.trim() ? { body: body.trim() } : {}),
      ...(admin
        ? {
            internal,
            ...(status ? { status } : {}),
            ...(assignedTo !== undefined
              ? { assignedTo: assignedTo || null }
              : {}),
          }
        : {}),
    };
    const fingerprint = JSON.stringify(payload);
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    try {
      const result = await request<FeedbackDetail>(
        `${endpoint}/${record.id}/actions`,
        { ...payload, clientRequestId: attempt.current.key },
      );
      if (live.current) {
        setBody('');
        setStatus('');
        setAssignedTo(undefined);
        attempt.current = null;
        onSaved(result);
      }
    } catch (error) {
      if (live.current) onError(error);
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  return (
    <section className={panelClass} aria-label={t.details}>
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="text-xl font-bold break-words">{record.subject}</h2>
        <span className="rounded-full bg-green-50 px-3 py-1 text-sm font-semibold text-green-900">
          {admin && record.status === 'AWAITING_RESPONSE'
            ? t.waitingUser
            : t[record.status]}
        </span>
      </div>
      <p className="text-xs text-slate-500">
        {feedbackReference(record.id)} · {t[record.source]} ·{' '}
        {t[record.category]}
      </p>
      {admin && (
        <p className="text-sm break-words text-slate-600">
          {record.reporter_name}
          {record.business_name ? ` · ${record.business_name}` : ''}
        </p>
      )}
      <p className="break-words whitespace-pre-wrap">{record.description}</p>
      {record.reference && (
        <p className="break-words">
          {t.reference}: {record.reference}
        </p>
      )}
      {record.context_path && (
        <p className="text-sm break-words text-slate-600">
          {t.context}: {record.context_path}
        </p>
      )}
      <ol className="space-y-3">
        {events.map((event) => (
          <li
            key={event.id}
            className={`rounded-xl border p-4 ${event.internal ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'}`}
          >
            <p className="text-xs font-semibold">
              {event.internal
                ? t.internal
                : event.author_kind === 'ADMIN'
                  ? t.admin
                  : t.you}{' '}
              · {new Date(event.created_at).toLocaleString()}
            </p>
            <p className="mt-2 break-words whitespace-pre-wrap">
              {event.body || t.activity}
            </p>
            <p className="mt-2 text-xs text-slate-600">
              {admin && event.status === 'AWAITING_RESPONSE'
                ? t.waitingUser
                : t[event.status]}
            </p>
          </li>
        ))}
      </ol>
      <form className="space-y-3 border-t pt-4" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-3">
          {admin && (
            <>
              <label className="block">
                {t.status}
                <select
                  className={inputClass}
                  value={status || record.status}
                  onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {admin && s === 'AWAITING_RESPONSE'
                        ? t.waitingUser
                        : t[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                {t.assignee}
                <select
                  className={inputClass}
                  value={assignedTo ?? record.assigned_to ?? ''}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  <option value="">{t.unassigned}</option>
                  {!staff.some(
                    (s) => s.user_id === (assignedTo ?? record.assigned_to),
                  ) &&
                    (assignedTo ?? record.assigned_to) && (
                      <option value={assignedTo ?? record.assigned_to ?? ''}>
                        {assignedTo ?? record.assigned_to}
                      </option>
                    )}
                  {staff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={internal}
                  onChange={(e) => setInternal(e.target.checked)}
                />
                {t.internal}
              </label>
              <p className="text-sm text-slate-600">
                {internal ? t.privateHint : t.publicHint}
              </p>
            </>
          )}
          <label className="block">
            {t.reply}
            <textarea
              className={inputClass}
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              minLength={2}
              maxLength={4000}
              required={!admin}
            />
          </label>
          {!admin && record.status === 'RESOLVED' && (
            <p className="text-sm text-slate-600">{t.reopen}</p>
          )}
          <button
            className={buttonClass}
            disabled={
              busy ||
              (!admin && body.trim().length < 2) ||
              (admin && !body.trim() && !status && assignedTo === undefined)
            }
          >
            {busy ? t.sending : admin ? t.update : t.sendReply}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
