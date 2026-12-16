'use client';
import { Input } from '@vt/ui/components/input';
import { Button } from '@vt/ui/components/button';
import { BRAND_NAME } from '@/config/brand';
import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Textarea } from '@vt/ui/components/textarea';
import {
  PageHeading,
  Panel,
  usePlatformStaff,
} from '@/components/platform-shell';
import { isDefinitiveReviewError } from '@/lib/document-reviews';
import { safePlatformWrite } from '@/lib/safe-write';
import { platformFetch, PlatformError } from '@/lib/platform';
import { indianLocales } from '@vt/i18n';
import { useVtNamespace } from '@vt/i18n/react';

type StaffRow = {
  user_id: string | null;
  email: string;
  staff_role: string;
  is_active: boolean;
};
type Account = { user_id: string; email: string };
const approvedRoles: Record<string, 'SUPER_ADMIN' | 'ADMIN'> = {
  'lakshaygoyal5280@gmail.com': 'SUPER_ADMIN',
  '007rohanprasad@gmail.com': 'ADMIN',
  'niyazumra3@gmail.com': 'ADMIN',
  'shivendrasinghkushwah00n@gmail.com': 'ADMIN',
};

function diagnosticCode(caught: unknown) {
  return caught instanceof PlatformError &&
    caught.code &&
    /^[A-Z][A-Z0-9_]{1,79}$/.test(caught.code)
    ? caught.code
    : '';
}
export default function StaffPage() {
  const { t, language } = useVtNamespace('vtAdminAccess');
  const roleLabel = (value: string) =>
    value === 'ADMIN' || value === 'SUPER_ADMIN'
      ? t(`roles.${value}`)
      : t('unknownRole', { code: value });
  const actor = usePlatformStaff().userId;
  const [confirmed, setConfirmed] = useState(false);
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<Account | null>(null);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [directoryStatus, setDirectoryStatus] = useState<
    'loading' | 'ready' | 'failed'
  >('loading');
  const directoryRead = useRef(0);
  const retireDirectory = useCallback(() => {
    directoryRead.current++;
  }, []);
  const [role, setRole] = useState<'SUPER_ADMIN' | 'ADMIN'>('ADMIN');
  const [active, setActive] = useState(true);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState<'saved' | 'revoked' | null>(null);
  const [error, setError] = useState<{
    kind:
      | 'directory'
      | 'roster'
      | 'missing'
      | 'lookup'
      | 'confirm'
      | 'refresh'
      | 'save';
    code?: string;
  } | null>(null);
  async function loadStaff() {
    const read = ++directoryRead.current;
    setDirectoryStatus('loading');
    setStaff([]);
    try {
      const result = await platformFetch<{ data: StaffRow[] }>('/staff');
      if (
        !Array.isArray(result.data) ||
        result.data.length > 4 ||
        result.data.some(
          (p) =>
            typeof p.email !== 'string' ||
            typeof p.staff_role !== 'string' ||
            typeof p.is_active !== 'boolean' ||
            (p.user_id !== null && typeof p.user_id !== 'string'),
        )
      )
        throw new Error();
      if (read === directoryRead.current) {
        setStaff(result.data);
        setDirectoryStatus('ready');
      }
    } catch (caught) {
      if (read === directoryRead.current) setDirectoryStatus('failed');
      throw caught;
    }
  }
  useEffect(() => {
    void Promise.resolve()
      .then(loadStaff)
      .catch((caught) =>
        setError({ kind: 'directory', code: diagnosticCode(caught) }),
      );
    return retireDirectory;
  }, [retireDirectory]);
  async function find(event: React.FormEvent) {
    event.preventDefault();
    if (uncertain || busy) return;
    setBusy(true);
    setError(null);
    setAccount(null);
    setConfirmed(false);
    setMessage(null);
    setReason('');
    try {
      const fixedRole = approvedRoles[email.trim().toLowerCase()];
      if (!fixedRole) {
        setError({ kind: 'roster' });
        return;
      }
      const result = await platformFetch<{ data: Account | null }>(
        `/staff?email=${encodeURIComponent(email.trim())}`,
      );
      if (!result.data) {
        setError({ kind: 'missing' });
        return;
      }
      const found = result.data;
      if (
        typeof found.user_id !== 'string' ||
        !found.user_id.trim() ||
        found.email?.toLowerCase() !== email.trim().toLowerCase()
      ) {
        setError({ kind: 'lookup' });
        return;
      }
      setAccount(found);
      setRole(fixedRole);
      setActive(
        staff.find((person) => person.email === found.email.toLowerCase())
          ?.is_active ?? true,
      );
    } catch (caught) {
      setError({ kind: 'lookup', code: diagnosticCode(caught) });
    } finally {
      setBusy(false);
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!account || busy || (!uncertain && !currentRow)) return;
    if (!confirmed) {
      setError({ kind: 'confirm' });
      return;
    }
    if (reason.trim().length < 5 || reason.length > 500) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await safePlatformWrite(actor, '/staff', {
        userId: account.user_id,
        role,
        active,
        reason,
      });
      setUncertain(false);
      setConfirmed(false);
      setMessage(active ? 'saved' : 'revoked');
      setReason('');
      try {
        await loadStaff();
      } catch {
        setError({ kind: 'refresh' });
      }
    } catch (caught) {
      setUncertain(!isDefinitiveReviewError(caught));
      setError({ kind: 'save', code: diagnosticCode(caught) });
    } finally {
      setBusy(false);
    }
  }
  const currentRow =
    directoryStatus === 'ready' && account
      ? staff.find(
          (p) =>
            p.user_id === account.user_id &&
            p.email.toLowerCase() === account.email.toLowerCase() &&
            p.staff_role === role,
        )
      : undefined;
  return (
    <div lang={indianLocales[language]}>
      <PageHeading
        eyebrow={t('superOnly')}
        title={t('staff')}
        description={t('description', { brand: BRAND_NAME })}
      />
      <p className="mb-6 max-w-4xl rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        {t('staffView.restrictions')}
      </p>
      {uncertain && (
        <p
          role="alert"
          className="mb-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          {t('uncertain')}
        </p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel className="min-w-0">
          <h2 className="text-lg font-semibold">{t('staffView.identity')}</h2>
          <form
            onSubmit={find}
            className="mt-5 flex flex-col gap-3 sm:flex-row"
          >
            <label className="min-w-0 flex-1 text-sm font-semibold">
              {t('email')}
              <Input
                disabled={busy || uncertain}
                type="email"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setAccount(null);
                  setConfirmed(false);
                  setMessage(null);
                }}
                className="mt-2 min-h-11 w-full"
              />
            </label>
            <Button disabled={busy || uncertain} className="min-h-11 self-end">
              {t('find')}
            </Button>
          </form>
          {account && (
            <form onSubmit={save} className="mt-7 space-y-5 border-t pt-6">
              <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm break-words">
                <p>
                  {t('verified')} <b>{account.email}</b>
                </p>
                <p className="font-semibold">
                  {t('fixedRole')} {roleLabel(role)}
                </p>
                <details>
                  <summary className="min-h-11 cursor-pointer py-3 font-medium text-emerald-800">
                    {t('staffView.technical')}
                  </summary>
                  <p className="font-mono text-xs break-all select-text">
                    {account.user_id}
                  </p>
                </details>
              </div>
              <h2 className="text-lg font-semibold">{t('staffView.change')}</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <dt className="text-sm text-slate-600">
                    {t('staffView.before')}
                  </dt>
                  <dd className="mt-2 font-semibold">
                    {currentRow
                      ? t(currentRow.is_active ? 'active' : 'inactive')
                      : t('staffView.unknown')}
                  </dd>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <dt className="text-sm text-emerald-800">
                    {t('staffView.after')}
                  </dt>
                  <dd className="mt-2 font-semibold text-emerald-900">
                    {roleLabel(role)} · {t(active ? 'active' : 'inactive')}
                  </dd>
                </div>
              </dl>
              {role === 'SUPER_ADMIN' && (
                <p className="text-sm font-medium text-slate-700">
                  {t('staffView.protected')}
                </p>
              )}
              <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={active}
                  disabled={busy || uncertain || role === 'SUPER_ADMIN'}
                  onChange={(event) => {
                    setActive(event.target.checked);
                    setConfirmed(false);
                  }}
                  className="size-4 shrink-0 accent-emerald-700"
                />
                {t('accessActive')}
              </label>
              <h2 className="text-lg font-semibold">
                {t('staffView.confirm')}
              </h2>
              <div>
                <label
                  htmlFor="staff-access-reason"
                  className="block text-sm font-semibold"
                >
                  {t('reason')}
                </label>
                <Textarea
                  id="staff-access-reason"
                  disabled={busy || uncertain}
                  required
                  minLength={5}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setConfirmed(false);
                  }}
                  aria-describedby="access-reason-help"
                  className="mt-2 min-h-28 w-full"
                />
              </div>
              <p id="access-reason-help" className="text-sm text-slate-600">
                {t('staffView.reasonHelp')}
              </p>
              {reason.length > 0 && reason.trim().length < 5 && (
                <p className="text-sm text-red-800">
                  {t('staffView.invalidReason')}
                </p>
              )}
              <label className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-300 p-4 text-sm leading-6">
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={
                    busy || uncertain || !currentRow || reason.trim().length < 5
                  }
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-1 size-4 shrink-0 accent-emerald-700"
                />
                {t(active ? 'confirmActive' : 'confirmRevoked', {
                  email: account.email,
                  role: roleLabel(role),
                })}
              </label>
              <Button
                disabled={
                  busy ||
                  (!uncertain &&
                    (!currentRow || !confirmed || reason.trim().length < 5))
                }
                className="min-h-11 w-full bg-emerald-800 text-white hover:bg-emerald-900 sm:w-auto"
              >
                {t(busy ? 'saving' : uncertain ? 'retry' : 'save')}
              </Button>
            </form>
          )}
          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"
            >
              {error.kind === 'missing'
                ? t('errors.missing', { brand: BRAND_NAME })
                : t(`errors.${error.kind}`)}{' '}
              {error.code && <code>{error.code}</code>}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"
            >
              {t(message)}
            </p>
          )}
        </Panel>
        <Panel className="min-w-0">
          <h2 className="text-lg font-semibold">{t('current')}</h2>
          {directoryStatus === 'loading' && (
            <p role="status" className="mt-4 text-sm text-slate-600">
              {t('staffView.directoryLoading')}
            </p>
          )}
          {directoryStatus !== 'loading' && !staff.length && (
            <p className="mt-4 text-sm text-slate-600">
              {t('rosterUnavailable')}
            </p>
          )}
          <ul className="mt-4 space-y-3 text-sm">
            {staff.map((person) => (
              <li
                key={person.email}
                className="rounded-xl border border-slate-200 p-4 break-words"
              >
                <p className="font-semibold text-slate-900">{person.email}</p>
                <p className="mt-2 text-slate-600">
                  {roleLabel(person.staff_role)} ·{' '}
                  {!person.user_id
                    ? t('awaiting', { brand: BRAND_NAME })
                    : t(person.is_active ? 'active' : 'inactive')}
                </p>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            disabled={busy || uncertain || directoryStatus === 'loading'}
            className="mt-5 min-h-11 w-full whitespace-normal"
            onClick={() => {
              setConfirmed(false);
              void loadStaff()
                .then(() => setError(null))
                .catch((caught) =>
                  setError({ kind: 'directory', code: diagnosticCode(caught) }),
                );
            }}
          >
            {t('staffView.refresh')}
          </Button>
          <Link
            className="mt-3 flex min-h-11 items-center font-medium text-emerald-800 underline"
            href="/audit"
          >
            {t('staffView.auditLink')}
          </Link>
        </Panel>
      </div>
    </div>
  );
}
