'use client';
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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

  const scope = useScope();
  return scope.userId && scope.businessId ? (
    <Beneficiary key={`${scope.userId}:${scope.businessId}`} {...scope} />
  ) : (
    <p>{vt('m8a999b600920')}</p>
  );
}
function Beneficiary({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const vt = useWorkflowMessages();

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
      aria-label={vt('mab4cd1539e56')}
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">{vt('mab4cd1539e56')}</h2>
      <p>
        {vt('md106a0180102')} {BRAND_CONFIG.name} {vt('m2b4c84ff86c5')}
      </p>
      {query.isFetching ? (
        <p role="status">{vt('ma500a58a51fc')}</p>
      ) : query.isError ? (
        <p role="alert">
          {vt('m64d13e344617')}{' '}
          <Button onClick={() => void query.refetch()}>
            {vt('m2e37fdd3f856')}
          </Button>
        </p>
      ) : query.data?.owner ? (
        <>
          {query.data.beneficiary ? (
            <div className="space-y-3 rounded border border-sage/30 bg-green-50 p-4">
              <h3 className="font-semibold text-green-900">
                {vt('freightBeneficiarySaved')}
              </h3>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-ink-muted">{vt('m53477ca834fa')}</dt>
                  <dd className="font-semibold break-words">
                    {query.data.beneficiary.accountHolder}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">{vt('mf7573b7f5db0')}</dt>
                  <dd className="font-semibold">
                    •••• {query.data.beneficiary.accountNumber.slice(-4)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">{vt('mf3d8c96e7194')}</dt>
                  <dd className="font-semibold">
                    {query.data.beneficiary.ifsc}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">{vt('mc94fbda69529')}</dt>
                  <dd>{query.data.beneficiary.version}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="rounded border border-amber-300 bg-amber-50 p-4 text-sm">
              {vt('m4d66d147338f')}
            </p>
          )}
          <h3 className="pt-3 font-semibold">{vt('freightBeneficiaryEdit')}</h3>
          <form
            onSubmit={(event) => void submit(event)}
            className="grid items-end gap-4 text-sm sm:grid-cols-2"
          >
            <label>
              {vt('m53477ca834fa')}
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
              {vt('mf7573b7f5db0')}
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
              {vt('mf3d8c96e7194')}
              <input
                className={inputClass}
                required
                pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}"
                maxLength={11}
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value)}
              />
            </label>
            <Button type="submit" className="min-h-11" disabled={pending}>
              {pending ? vt('m23e39291d613') : vt('mbbeacdbf2bba')}
            </Button>
          </form>
        </>
      ) : (
        <p>{vt('mca86e55685a5')}</p>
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
  const vt = useWorkflowMessages();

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
      aria-label={vt('m26c81e8be027')}
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">{vt('m45d6da683d3f')}</h2>
      <p>
        {vt('md6c13d5e9292')} {BRAND_CONFIG.name} {vt('mbde4fc3db11c')}
      </p>
      {query.isFetching && <p role="status">{vt('mf09423a5bde4')}</p>}
      {query.isError && <p role="alert">{vt('m18eb7cc73647')}</p>}
      {query.data && (
        <>
          {!query.data.rows.length && <p>{vt('m136b0b115ba6')}</p>}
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
        {vt('m040a0434da1d')}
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
  const vt = useWorkflowMessages();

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
    <article className="space-y-4 rounded-card border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold break-all">{i.paymentReference}</h3>
          <p className="mt-2 rounded border border-line bg-sand-canvas p-2 text-sm">
            {bankStatus(i.status)}
          </p>
        </div>
        <p className="font-archivo text-2xl font-bold tabular-nums">
          {i.currency} {formatMinor(i.amountMinor)}
        </p>
      </div>
      <details className="rounded border border-line p-3 text-sm">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {vt('freightInstructionAudit')}
        </summary>
        <div className="space-y-2 pt-2 break-all">
          <p>
            {vt('m0ccaf5b37c70')} {i.payerBusinessId} {vt('m143a082d365e')}{' '}
            {i.payeeBusinessId}
          </p>
          <p>
            {vt('me439a1b29396')} {i.orderVersion} {vt('mfa2dd5b43c63')}{' '}
            {i.freightEstimateId || vt('mca1844969742')} {vt('md608e2762020')}{' '}
            {i.beneficiary.version}
          </p>
        </div>
      </details>
      <p>
        {i.beneficiary.accountHolder} {vt('m86b92318d6c9')}{' '}
        {i.beneficiary.accountLast4} · {i.beneficiary.ifsc}
      </p>
      {i.claimedUtr && (
        <p>
          {vt('m96eaeba21c84')} {i.claimedUtr}
        </p>
      )}
      {!latest && <p>{vt('m592fc00c8b9c')}</p>}
      {latest && owner && !['VOIDED', 'REVERSED'].includes(i.status) ? (
        <fieldset disabled={pending || !fresh} className="space-y-3">
          {i.status === 'PAYER_CLAIMED' && (
            <>
              <label>
                {vt('m75e9824e31bd')}
                <input
                  className={inputClass}
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  autoComplete="off"
                />
              </label>
              <label>
                {vt('mf94e5f760ff2')}
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label>
                {vt('ma569a10553d5')}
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
                {vt('m11d766cedcb4')}
              </label>
            </>
          )}
          <label>
            {vt('me2528b4c9af2')}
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
              {vt('m1eb69ba6df09')}
            </Button>
          )}
          {i.status === 'DISPUTED' ? (
            <Button
              variant="outline"
              onClick={() => void action('withdraw-dispute')}
            >
              {vt('m306aa4ae862e')}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void action('dispute')}>
              {vt('m1ba5c6d2fb5a')}
            </Button>
          )}
          {(i.status === 'PAYEE_CONFIRMED' ||
            (i.status === 'DISPUTED' && !!i.confirmedAmountMinor)) && (
            <Button
              variant="outline"
              onClick={() => void action('record-reversal')}
            >
              {vt('m61a0f80fb893')}
            </Button>
          )}
        </fieldset>
      ) : !owner ? (
        <p>{vt('mf4f9b75d1978')}</p>
      ) : null}
      <Button variant="outline" onClick={() => void history()}>
        {vt('mda836b8b2571')}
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
