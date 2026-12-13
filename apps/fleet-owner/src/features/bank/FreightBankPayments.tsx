import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import {
  toMinor,
  formatMinor,
  bankOwner,
  bankStatus,
  bankWriter,
  currentInstruction,
  instructionIdentity,
  type BankInstruction,
} from './bankPayment';
function useLifetime() {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return alive;
}
function useScope() {
  const { session } = useAuth();
  return {
    userId: session?.user?.userId ?? session?.userId ?? '',
    businessId: apiOwnerRepository.getActiveBusinessId() || '',
  };
}
const inputClass = 'min-h-11 w-full rounded border border-line p-2';
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'Request not confirmed. Refresh before retrying.';
export function FleetBankBeneficiary() {
  const scope = useScope();
  return scope.userId && scope.businessId ? (
    <Beneficiary key={`${scope.userId}:${scope.businessId}`} {...scope} />
  ) : (
    <p>Sign in to a fleet business to configure bank payments.</p>
  );
}
function Beneficiary({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const alive = useLifetime();
  const write = useRef(bankWriter()).current;
  const lock = useRef(false);
  const [pending, setPending] = useState(false),
    [feedback, setFeedback] = useState('');
  const [holder, setHolder] = useState(''),
    [number, setNumber] = useState(''),
    [ifsc, setIfsc] = useState('');
  const query = useQuery({
    queryKey: ['fleet', 'bank-beneficiary', userId, businessId],
    queryFn: async () => {
      const owner = await bankOwner(userId, businessId);
      if (!owner) return { owner: false, beneficiary: null };
      try {
        return {
          owner: true,
          beneficiary: await httpClient.get<{
            businessId: string;
            version: number;
            accountHolder: string;
            accountNumber: string;
            ifsc: string;
          }>(`/api/v1/businesses/${businessId}/bank-beneficiary`),
        };
      } catch (e) {
        if (
          e &&
          typeof e === 'object' &&
          'code' in e &&
          e.code === 'BANK_BENEFICIARY_MISSING'
        )
          return { owner: true, beneficiary: null };
        throw e;
      }
    },
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setFeedback('');
    try {
      if (!(await bankOwner(userId, businessId)))
        throw new Error('Only the business owner can change the beneficiary.');
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Business changed. Reopen bank payments.');
      if (
        !alive.current ||
        apiOwnerRepository.getActiveBusinessId() !== businessId
      )
        return;
      const saved = await write<{ businessId: string; version: number }>(
        'put',
        `/api/v1/businesses/${businessId}/bank-beneficiary`,
        {
          accountHolder: holder.trim(),
          accountNumber: number.trim(),
          ifsc: ifsc.trim().toUpperCase(),
        },
      );
      if (saved.businessId !== businessId || !saved.version)
        throw new Error(
          'Beneficiary was not confirmed. Refresh before retrying.',
        );
      if (apiOwnerRepository.getActiveBusinessId() !== businessId) return;
      setNumber('');
      setFeedback(
        `Beneficiary version ${saved.version} saved. Buyers must independently verify these details.`,
      );
      await query.refetch();
    } catch (e) {
      setFeedback(message(e));
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  return (
    <section
      aria-label="Carrier bank beneficiary"
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">Carrier bank beneficiary</h2>
      <p>
        Use your carrier business account. Changes create a new beneficiary
        version; unresolved transfer claims or disputes must be reconciled
        first. {BRAND_CONFIG.name} records party statements and does not verify
        bank ownership.
      </p>
      {query.isFetching ? (
        <p role="status">Checking owner access…</p>
      ) : query.isError ? (
        <p role="alert">
          Could not load beneficiary.{' '}
          <Button onClick={() => void query.refetch()}>
            Retry beneficiary
          </Button>
        </p>
      ) : query.data?.owner ? (
        <>
          {query.data.beneficiary ? (
            <p>
              Current: {query.data.beneficiary.accountHolder} · Account ending{' '}
              {query.data.beneficiary.accountNumber.slice(-4)} · IFSC{' '}
              {query.data.beneficiary.ifsc} · Version{' '}
              {query.data.beneficiary.version}
            </p>
          ) : (
            <p>No beneficiary configured.</p>
          )}
          <form
            onSubmit={(event) => void submit(event)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <label>
              Account holder
              <input
                className={inputClass}
                required
                minLength={3}
                maxLength={160}
                value={holder}
                onChange={(e) => setHolder(e.target.value)}
              />
            </label>
            <label>
              Account number
              <input
                className={inputClass}
                required
                inputMode="numeric"
                pattern="[0-9]{6,20}"
                autoComplete="off"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
              />
            </label>
            <label>
              IFSC
              <input
                className={inputClass}
                required
                pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}"
                maxLength={11}
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save carrier beneficiary'}
            </Button>
          </form>
        </>
      ) : (
        <p>
          Only the business owner can view or change bank details. Contact your
          carrier owner.
        </p>
      )}
      {!!feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
export function FreightBankInstructions({
  consignmentId,
}: {
  consignmentId: string;
}) {
  const scope = useScope();
  return scope.userId &&
    scope.businessId &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(consignmentId) ? (
    <Instructions
      key={`${scope.userId}:${scope.businessId}:${consignmentId}`}
      {...scope}
      consignmentId={consignmentId}
    />
  ) : null;
}
function Instructions({
  userId,
  businessId,
  consignmentId,
}: {
  userId: string;
  businessId: string;
  consignmentId: string;
}) {
  const query = useQuery({
    queryKey: ['fleet', 'bank-instructions', userId, businessId, consignmentId],
    queryFn: async () => {
      const [owner, rows] = await Promise.all([
        bankOwner(userId, businessId),
        httpClient.get<BankInstruction[]>(
          `/api/v1/consignments/${consignmentId}/bank-instructions`,
        ),
      ]);
      return {
        owner,
        rows: rows.filter(
          (i) => i.purpose === 'FREIGHT' && i.payeeBusinessId === businessId,
        ),
      };
    },
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  return (
    <section
      aria-label="Carrier freight payments"
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">Carrier freight bank payments</h2>
      <p>
        A UTR or screenshot is a payer report. Confirm only after independently
        finding the exact credit in your bank statement. {BRAND_CONFIG.name} has
        not received or bank-verified this payment.
      </p>
      {query.isFetching && <p role="status">Refreshing payment records…</p>}
      {query.isError && (
        <p role="alert">
          Payment records unavailable. Previous records may be stale; refresh
          before acting.
        </p>
      )}
      {query.data && (
        <>
          {!query.data.rows.length && (
            <p>
              No freight instruction payable to this carrier. The buyer must
              accept the current quote and issue the freight instruction.
            </p>
          )}
          {query.data.rows.map((instruction, index) => (
            <Payment
              key={instructionIdentity(instruction)}
              {...{ userId, businessId, consignmentId, instruction }}
              fresh={!query.isFetching && !query.isError}
              owner={query.data.owner}
              latest={index === 0}
              refresh={() => query.refetch()}
            />
          ))}
        </>
      )}
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Refresh freight payments
      </Button>
    </section>
  );
}
function Payment({
  userId,
  businessId,
  consignmentId,
  instruction: i,
  owner,
  fresh,
  latest,
  refresh,
}: {
  userId: string;
  businessId: string;
  consignmentId: string;
  instruction: BankInstruction;
  owner: boolean;
  fresh: boolean;
  latest: boolean;
  refresh: () => Promise<unknown>;
}) {
  const alive = useLifetime();
  const write = useRef(bankWriter()).current,
    lock = useRef(false);
  const [pending, setPending] = useState(false),
    [feedback, setFeedback] = useState(''),
    [note, setNote] = useState(''),
    [utr, setUtr] = useState(''),
    [amount, setAmount] = useState(''),
    [creditedAt, setCreditedAt] = useState(''),
    [checked, setChecked] = useState(false);
  const [events, setEvents] = useState<
    { id: string; kind: string; created_at: string }[] | null
  >(null);
  const action = async (
    kind: 'confirm-credit' | 'dispute' | 'withdraw-dispute' | 'record-reversal',
  ) => {
    if (lock.current || !fresh) return;
    lock.current = true;
    setPending(true);
    setFeedback('');
    try {
      if (!(await bankOwner(userId, businessId)))
        throw new Error(
          'Only the payee business owner may attest bank credit.',
        );
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Business changed. Reopen the payment.');
      await currentInstruction(consignmentId, businessId, i);
      if (note.trim().length < 10)
        throw new Error(
          'Explain the bank check or exception in at least 10 characters.',
        );
      let body: unknown = { note: note.trim() };
      if (kind === 'confirm-credit') {
        if (!checked)
          throw new Error('Check your own bank statement before confirming.');
        if (
          utr.trim().toUpperCase() !== i.claimedUtr ||
          toMinor(amount) !== i.amountMinor
        )
          throw new Error(
            'Enter the matching claimed UTR and exact credited amount.',
          );
        if (
          !creditedAt ||
          !Number.isFinite(Date.parse(creditedAt)) ||
          Date.parse(creditedAt) > Date.now()
        )
          throw new Error(
            'Enter a valid credit time that is not in the future.',
          );
        body = {
          utr: utr.trim().toUpperCase(),
          creditedAmountMinor: toMinor(amount),
          creditedAt: new Date(creditedAt).toISOString(),
          statementChecked: true,
          note: note.trim(),
        };
      }
      if (
        !alive.current ||
        apiOwnerRepository.getActiveBusinessId() !== businessId
      )
        return;
      const saved = await write<{ id: string; status: string }>(
        'post',
        `/api/v1/bank-instructions/${i.id}/${kind}`,
        body,
      );
      if (saved.id !== i.id || !saved.status)
        throw new Error(
          'Server did not confirm the action. Refresh before retrying.',
        );
      setFeedback(bankStatus(saved.status));
      await refresh();
    } catch (e) {
      setFeedback(message(e));
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  const history = async () => {
    try {
      setEvents(
        await httpClient.get(`/api/v1/bank-instructions/${i.id}/events`),
      );
    } catch (e) {
      setFeedback(message(e));
    }
  };
  return (
    <article className="space-y-3 rounded border border-line p-4">
      <h3 className="font-bold">{i.paymentReference}</h3>
      <p>{bankStatus(i.status)}</p>
      <p>
        {i.currency} {formatMinor(i.amountMinor)} · Payer {i.payerBusinessId} ·
        Payee {i.payeeBusinessId}
      </p>
      <p>
        Order revision {i.orderVersion} · Quote{' '}
        {i.freightEstimateId || 'Unavailable'} · Beneficiary version{' '}
        {i.beneficiary.version}
      </p>
      <p>
        {i.beneficiary.accountHolder} · Account ending{' '}
        {i.beneficiary.accountLast4} · {i.beneficiary.ifsc}
      </p>
      {i.claimedUtr && <p>Reported UTR: {i.claimedUtr}</p>}
      {!latest && (
        <p>
          Historical instruction. Use the latest current instruction for
          actions.
        </p>
      )}
      {latest && owner && !['VOIDED', 'REVERSED'].includes(i.status) ? (
        <fieldset disabled={pending || !fresh} className="space-y-3">
          {i.status === 'PAYER_CLAIMED' && (
            <>
              <label>
                Credited UTR
                <input
                  className={inputClass}
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  autoComplete="off"
                />
              </label>
              <label>
                Credited amount (₹)
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label>
                Credit date and time
                <input
                  className={inputClass}
                  type="datetime-local"
                  value={creditedAt}
                  onChange={(e) => setCreditedAt(e.target.value)}
                />
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                I checked this credit in our own bank statement
              </label>
            </>
          )}
          <label>
            Bank check or exception note
            <textarea
              className={inputClass}
              minLength={10}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {i.status === 'PAYER_CLAIMED' && (
            <Button
              disabled={pending}
              onClick={() => void action('confirm-credit')}
            >
              Confirm matching bank credit
            </Button>
          )}
          {i.status === 'DISPUTED' ? (
            <Button
              variant="outline"
              onClick={() => void action('withdraw-dispute')}
            >
              Withdraw our dispute
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void action('dispute')}>
              Report payment dispute
            </Button>
          )}
          {(i.status === 'PAYEE_CONFIRMED' ||
            (i.status === 'DISPUTED' && !!i.confirmedAmountMinor)) && (
            <Button
              variant="outline"
              onClick={() => void action('record-reversal')}
            >
              Record bank credit reversal
            </Button>
          )}
        </fieldset>
      ) : !owner ? (
        <p>
          Only the carrier owner can confirm bank credit or report payment
          exceptions.
        </p>
      ) : null}
      <Button variant="outline" onClick={() => void history()}>
        View payment history
      </Button>
      {events?.map((e) => (
        <p key={e.id}>
          {e.kind.replace(/_/g, ' ')} · {e.created_at}
        </p>
      ))}
      {!!feedback && <p role="status">{feedback}</p>}
    </article>
  );
}
