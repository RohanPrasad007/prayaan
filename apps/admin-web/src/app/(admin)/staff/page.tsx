'use client';
import { Input } from '@vt/ui/components/input';
import { Button } from '@vt/ui/components/button';
import { BRAND_NAME } from '@/config/brand';
import { useEffect, useState } from 'react';
import {
  PageHeading,
  Panel,
  usePlatformStaff,
} from '@/components/platform-shell';
import { isDefinitiveReviewError } from '@/lib/document-reviews';
import { safePlatformWrite } from '@/lib/safe-write';
import { platformFetch } from '@/lib/platform';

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

export default function StaffPage() {
  const actor = usePlatformStaff().userId;
  const [confirmed, setConfirmed] = useState(false);
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<Account | null>(null);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [role, setRole] = useState<'SUPER_ADMIN' | 'ADMIN'>('ADMIN');
  const [active, setActive] = useState(true);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function loadStaff() {
    setStaff([]);
    const result = await platformFetch<{ data: StaffRow[] }>('/staff');
    setStaff(result.data);
  }
  useEffect(() => {
    void Promise.resolve()
      .then(loadStaff)
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : 'Staff directory unavailable',
        ),
      );
  }, []);
  async function find(event: React.FormEvent) {
    event.preventDefault();
    if (uncertain) return;
    setBusy(true);
    setError('');
    setAccount(null);
    setConfirmed(false);
    try {
      const fixedRole = approvedRoles[email.trim().toLowerCase()];
      if (!fixedRole)
        throw new Error('Only the four approved team emails are eligible.');
      const result = await platformFetch<{ data: Account | null }>(
        `/staff?email=${encodeURIComponent(email.trim())}`,
      );
      if (!result.data)
        throw new Error(
          `No verified ${BRAND_NAME} account has that exact email. The person must sign in to ${BRAND_NAME} first.`,
        );
      const found = result.data;
      setAccount(found);
      setRole(fixedRole);
      setActive(
        staff.find((person) => person.email === found.email.toLowerCase())
          ?.is_active ?? true,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Account lookup failed',
      );
    } finally {
      setBusy(false);
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!account) return;
    if (!confirmed) {
      setError('Confirm the exact account and access change first.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await safePlatformWrite(actor, '/staff', {
        userId: account.user_id,
        role,
        active,
        reason,
      });
      setUncertain(false);
      setConfirmed(false);
      setMessage(active ? 'Staff access saved' : 'Staff access revoked');
      setReason('');
      try {
        await loadStaff();
      } catch {
        setError(
          'Access change is confirmed, but the directory refresh failed. Refresh the directory; do not repeat the access change.',
        );
      }
    } catch (caught) {
      setUncertain(!isDefinitiveReviewError(caught));
      setError(
        caught instanceof Error
          ? caught.message
          : 'Unable to save staff access',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="Super admin only"
        title="Staff access"
        description={`The four-person roster and roles are fixed. You can activate or deactivate an admin after their ${BRAND_NAME} email is verified.`}
      />
      {uncertain && (
        <p role="alert">
          The access change has an unknown outcome. Retry the unchanged
          confirmed action before editing.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <h2 className="text-lg font-bold">Find an account</h2>
          <form
            onSubmit={find}
            className="mt-5 flex flex-col gap-3 sm:flex-row"
          >
            <label className="flex-1 text-sm font-semibold">
              Exact account email
              <Input
                disabled={busy || uncertain}
                type="email"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setAccount(null);
                  setConfirmed(false);
                }}
                className="mt-2 w-full rounded-lg border p-3"
              />
            </label>
            <Button
              disabled={busy}
              className="self-end rounded-lg border px-5 py-3 text-sm font-bold disabled:opacity-50"
            >
              Find
            </Button>
          </form>
          {account && (
            <form onSubmit={save} className="mt-7 space-y-5 border-t pt-6">
              <label className="block rounded border p-3 text-sm">
                <Input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{' '}
                I confirm {active ? 'activating' : 'revoking'} {account.email}{' '}
                as {role}. This changes Admin access only.
              </label>
              <p className="text-sm">
                Verified account: <b>{account.email}</b>
              </p>
              <p className="text-sm font-semibold">
                Fixed role: {role === 'SUPER_ADMIN' ? 'Super admin' : 'Admin'}
              </p>
              <label className="flex items-center gap-3 text-sm font-semibold">
                <Input
                  type="checkbox"
                  checked={active}
                  disabled={busy || uncertain || role === 'SUPER_ADMIN'}
                  onChange={(event) => {
                    setActive(event.target.checked);
                    setConfirmed(false);
                  }}
                  className="size-4"
                />{' '}
                Access active
              </label>
              <label className="block text-sm font-semibold">
                Reason
                <Input
                  disabled={busy || uncertain}
                  required
                  minLength={5}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </label>
              <Button
                disabled={busy}
                className="bg-forest rounded-lg px-5 py-3 font-bold text-white disabled:opacity-50"
              >
                {busy
                  ? 'Saving…'
                  : uncertain
                    ? 'Retry exact access change'
                    : 'Save staff access'}
              </Button>
            </form>
          )}
          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg bg-red-50 p-3 text-red-700"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="text-forest mt-5 rounded-lg bg-emerald-50 p-3"
            >
              {message}
            </p>
          )}
        </Panel>
        <Panel>
          <h2 className="text-lg font-bold">Current staff</h2>
          <ul className="mt-4 divide-y text-sm">
            {staff.map((person) => (
              <li key={person.email} className="py-4">
                <p className="font-semibold">{person.email}</p>
                <p className="mt-1 text-slate-500">
                  {person.staff_role.replaceAll('_', ' ')} ·{' '}
                  {!person.user_id
                    ? `Awaiting verified ${BRAND_NAME} sign-in`
                    : person.is_active
                      ? 'Active'
                      : 'Revoked'}
                </p>
              </li>
            ))}
          </ul>
          {!staff.length && (
            <p className="mt-4 text-sm text-slate-500">Roster unavailable.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
