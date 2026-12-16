'use client';

import { deliveryCodeDeadline } from '../delivery-code-state';

import {
  receiptTrip,
  receiptAssignmentHelp,
  receiptOperationIdentity,
} from '../receipt-trip';
import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import { ordersBackPath, preserveOrdersView } from '../orders-list';
import { ActionHelp } from '@/components/action-help';
import { actionFailure } from '@/features/checkout/action-guidance';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@vt/ui/components/button';
import { Input } from '@vt/ui/components/input';
import { Alert, AlertDescription } from '@vt/ui/components/alert';
import { vtFetch, generateIdempotencyKey, isValidUuid } from '@/lib/api-client';
import Link from 'next/link';
import {
  pickupReadinessSchema,
  issuedPickupSchema,
  pickupDeadline,
} from '../pickup-code-state';
import { ProfileReadiness } from '@/features/packing/profile-readiness';
import {
  ConsignmentPacking,
  SavedPackingPlan,
} from '@/features/packing/consignment-packing';
import { addressLabel } from '@vt/ui/components/address-change-review';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import {
  readyFormSchema,
  readyPayload,
  selfDispatchFormSchema,
  sellerProofSchema,
  type ReadyValues,
  type SelfDispatchValues,
  type SellerProofValues,
  type SellerPickupReadiness,
} from './fulfilment-contract';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface Props {
  order: AggregateOrder;
  cargo: SupplierConsignment;
  userId: string;
  businessId: string;
  workspace: 'BUYER' | 'SELLER';
  canSell: boolean;
  canBuy: boolean;
  readValid: boolean;
  pickupMode?: 'inline' | 'link';
  pickupReturnTo?: string;
  onSaved: () => Promise<void>;
  onReceiptBlockedChange?: (blocked: boolean) => void;
}
function message(error: unknown) {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'DELIVERY_CODE_RATE_LIMIT'
  )
    return 'A delivery PIN was requested recently. Wait for its reissue countdown, or refresh receipt status to check the current timing. Use the existing unexpired PIN.';
  return actionFailure(error);
}
function holdReasons(
  operation: ReturnType<typeof useFulfilmentWrite>,
  readValid: boolean,
) {
  return [
    ...(operation.busy
      ? [
          'A fulfilment write or refresh is still pending. Wait for its response; do not submit another dispatch or code request.',
        ]
      : []),
    ...(operation.uncertain
      ? [
          'The previous outcome is uncertain. Use Refresh current order state and review the server result before retrying the same action.',
        ]
      : []),
    ...(!readValid
      ? [
          'Current order state is not confirmed. Refresh this order before continuing; cached status cannot authorize staging or dispatch.',
        ]
      : []),
  ];
}
function useFulfilmentWrite(onSaved: () => Promise<void>, readValid: boolean) {
  const lock = useRef(false),
    knownAccepted = useRef(false),
    attempts = useRef(new Map<string, string>()),
    mounted = useRef(true),
    valid = useRef(readValid);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [uncertain, setUncertain] = useState(false);
  useEffect(() => {
    valid.current = readValid;
    if (readValid) setUncertain(false);
  }, [readValid]);
  async function post<T>(path: string, body?: unknown): Promise<T> {
    if (!mounted.current || !valid.current)
      throw new Error(
        'The workspace or current order state changed. Refresh before continuing.',
      );
    const fingerprint = path + JSON.stringify(body);
    let key = attempts.current.get(fingerprint);
    if (!key) {
      key = generateIdempotencyKey('fulfilment');
      attempts.current.set(fingerprint, key);
    }
    const response = await vtFetch<T>(path, {
      method: 'POST',
      idempotencyKey: key,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!mounted.current)
      throw Error(
        'The pickup workspace changed; the previous response was retired.',
      );
    return response.data;
  }
  async function run(
    operation: (
      post: <T>(path: string, body?: unknown) => Promise<T>,
    ) => Promise<unknown>,
  ) {
    if (lock.current || uncertain || !valid.current || !mounted.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    let accepted = false;
    try {
      await operation(post);
      if (!mounted.current) return;
      accepted = true;
      knownAccepted.current = true;
      await onSaved();
      attempts.current.clear();
      knownAccepted.current = false;
      setUncertain(false);
      setNotice('Saved and refreshed from the server.');
    } catch (e) {
      if (!mounted.current) return;
      setError(message(e));
      try {
        await onSaved();
        if (accepted) {
          attempts.current.clear();
          knownAccepted.current = false;
        }
        setUncertain(false);
        setNotice(
          accepted
            ? 'The write succeeded; refreshed server state is shown.'
            : 'Server state was refreshed. Review it before retrying this same action.',
        );
      } catch {
        setUncertain(true);
        setNotice(
          accepted
            ? 'The write succeeded but current state could not be refreshed. Do not resubmit; refresh this order.'
            : 'The outcome is uncertain. Refresh this order before another action; no local success is invented.',
        );
      }
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function reconcile() {
    if (lock.current || !mounted.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await onSaved();
      if (mounted.current) {
        if (knownAccepted.current) {
          attempts.current.clear();
          knownAccepted.current = false;
        }
        setUncertain(false);
        setNotice(
          'Order refresh completed. Review the current server state before retrying the same action.',
        );
      }
    } catch (e) {
      if (mounted.current) {
        setUncertain(true);
        setError(message(e));
        setNotice(
          'Current state could not be refreshed. Keep the same action pending; do not start another dispatch.',
        );
      }
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return { run, reconcile, busy, error, notice, uncertain };
}
function Feedback({
  operation,
}: {
  operation: ReturnType<typeof useFulfilmentWrite>;
}) {
  const vt = useWorkflowMessages();

  return (
    <>
      {operation.uncertain && (
        <Button
          type="button"
          variant="outline"
          disabled={operation.busy}
          onClick={() => void operation.reconcile()}
        >
          {vt('m61e9cb20808d')}
        </Button>
      )}
      {operation.error && (
        <Alert variant="destructive">
          <AlertDescription>{operation.error}</AlertDescription>
        </Alert>
      )}
      {operation.notice && (
        <p role="status" className="text-sm">
          {operation.notice}
        </p>
      )}
    </>
  );
}
export function ConsignmentFulfilment(props: Props) {
  const vt = useWorkflowMessages();

  const { cargo, businessId, canSell, canBuy, userId } = props;
  if (!isValidUuid(cargo.consignmentId) || !userId || !businessId) return null;
  if (canSell && cargo.supplierId === businessId)
    return (
      <SellerPickup
        key={`${userId}:${businessId}:${props.order.orderId}:${cargo.consignmentId}`}
        {...props}
      />
    );
  if (
    canBuy &&
    props.order.buyerId === businessId &&
    (cargo.sellerDispatch ||
      cargo.tripId ||
      cargo.status === 'delivery_pending_confirmation')
  )
    return (
      <BuyerReceipt
        key={`${userId}:${businessId}:${receiptOperationIdentity(props.order, cargo)}`}
        {...props}
      />
    );
  if (cargo.supplierId === businessId && !canSell)
    return <p role="status">{vt('m697a2c335f57')}</p>;
  if (props.order.buyerId === businessId)
    return (
      <p role="status">{canBuy ? vt('m93f68b10175a') : vt('mb7eb94dbe676')}</p>
    );
  return null;
}
type PickupPin = {
  code: string;
  expiresAt: number;
  reissueAt: number;
  tripId: string;
  challengeId: string;
  readinessSequenceAtIssue: number;
};

/** PIN lifetime follows the seller/consignment, not the editable cargo revision.
 * Keep forms and pending writes version-scoped inside the child as before.
 */
function SellerPickup(props: Props) {
  const [code, setCode] = useState<PickupPin | null>(null);
  const readinessReadsRef = useRef(0);
  return (
    <SellerFulfilment
      key={props.cargo.version}
      {...props}
      code={code}
      setCode={setCode}
      readinessReadsRef={readinessReadsRef}
    />
  );
}

function SellerFulfilment({
  cargo,
  order,
  userId,
  businessId,
  readValid,
  onSaved,
  pickupMode = 'inline',
  pickupReturnTo,
  code,
  setCode,
  readinessReadsRef,
}: Props & {
  code: PickupPin | null;
  setCode: (code: PickupPin | null) => void;
  readinessReadsRef: { current: number };
}) {
  const workflowText = useWorkflowPresentation();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const [clock, setClock] = useState(Date.now());
  const helpId = useId();
  const [measuredMode, setMeasuredMode] = useState(false);
  const status = cargo.backendStatus ?? String(cargo.status).toUpperCase();
  const prePickup =
    ['PENDING', 'ASSIGNED', 'READY', 'READY_FOR_DISPATCH'].includes(status) &&
    !cargo.sellerDispatch;
  const readiness = useQuery({
    queryKey: [
      'vendor',
      'seller-pickup-readiness',
      userId,
      businessId,
      order.orderId,
      cargo.consignmentId,
    ],
    enabled: prePickup && pickupMode === 'inline',
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    retry: false,
    refetchInterval: 30_000,
    queryFn: async () => {
      const readSequence = ++readinessReadsRef.current;
      const state = (
        await vtFetch<SellerPickupReadiness>(
          `/api/v1/consignments/${cargo.consignmentId}/pickup-code-readiness`,
          { cache: 'no-store' },
        )
      ).data;
      const result = pickupReadinessSchema.safeParse(state);
      if (!result.success || result.data.consignmentId !== cargo.consignmentId)
        throw new Error(
          'Pickup readiness or PIN timing is incomplete. Refresh prerequisites; the API and Vendor versions must match.',
        );
      // Only non-secret read metadata is cached; never the issued PIN.
      return { ...result.data, readSequence };
    },
  });
  const operation = useFulfilmentWrite(async () => {
    if (prePickup && pickupMode === 'inline') {
      const result = await readiness.refetch();
      if (result.error) throw result.error;
    }
    await onSaved();
  }, readValid);
  const reissueDeadline = readiness.data
    ? pickupDeadline(
        readiness.data.reissueAt,
        readiness.data.serverNow,
        readiness.dataUpdatedAt,
      )
    : 0;
  const cooldown = Math.max(
    0,
    Math.ceil((Math.max(code?.reissueAt ?? 0, reissueDeadline) - clock) / 1000),
  );
  const remoteExpired = Boolean(
    readiness.data?.codeExpiresAt &&
    pickupDeadline(
      readiness.data.codeExpiresAt,
      readiness.data.serverNow,
      readiness.dataUpdatedAt,
    ) <= clock,
  );
  const refreshedCooldown = useRef('');
  useEffect(() => {
    if (!prePickup || pickupMode !== 'inline') return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [prePickup, pickupMode]);
  useEffect(() => {
    if (
      code &&
      (!prePickup ||
        clock >= code.expiresAt ||
        (!readiness.isFetching &&
          readiness.data &&
          // A read started before issuance cannot retire its new challenge.
          readiness.data.readSequence > code.readinessSequenceAtIssue &&
          (readiness.data.codeState !== 'ACTIVE' ||
            readiness.data.tripId !== code.tripId ||
            readiness.data.challengeId !== code.challengeId)))
    )
      setCode(null);
  }, [code, prePickup, clock, readiness.isFetching, readiness.data, setCode]);
  useEffect(() => {
    const target = readiness.data?.reissueAt;
    if (
      prePickup &&
      target &&
      readiness.data?.retryAfterSeconds &&
      clock >= reissueDeadline &&
      !readiness.isFetching &&
      refreshedCooldown.current !== target
    ) {
      refreshedCooldown.current = target;
      void readiness.refetch();
    }
  }, [clock, reissueDeadline, prePickup, readiness]);
  const blocked = operation.busy || operation.uncertain || !readValid;
  const holds = holdReasons(operation, readValid);
  const pickupReasons = [
    ...holds,
    ...(readiness.isFetching
      ? [
          'Checking current pickup prerequisites. Wait for the server response, or refresh pickup prerequisites after a failure.',
        ]
      : []),
    ...(readiness.isError
      ? [
          'Pickup permission could not be checked. Refresh pickup prerequisites; if access was denied, ask the business owner or sign in with an authorized account.',
        ]
      : []),
    ...(!readiness.isFetching &&
    !readiness.isError &&
    readiness.data?.canIssueCode !== true
      ? [
          readiness.data?.blocker?.action
            ? `${readiness.data.blocker.responsibleRole}: ${readiness.data.blocker.action}`
            : 'Current permission to generate a pickup PIN is not confirmed. Refresh pickup prerequisites; if it stays unavailable, ask the Seller business owner to check the assignment, cargo and freight.',
        ]
      : []),
  ];
  const readyForm = useForm<
    ReadyValues,
    unknown,
    z.output<typeof readyFormSchema>
  >({
    resolver: zodResolver(readyFormSchema),
    defaultValues: {
      weightKg: '',
      volumeM3: '',
      packageCount: '',
      packageEquivalent: '',
      requiredBodyType: cargo.cargoRequirements?.requiredBodyType ?? '',
      refrigeration:
        cargo.cargoRequirements?.requiresRefrigeration == null
          ? ''
          : cargo.cargoRequirements.requiresRefrigeration
            ? 'yes'
            : 'no',
      hazmat:
        cargo.cargoRequirements?.isHazmat == null
          ? ''
          : cargo.cargoRequirements.isHazmat
            ? 'yes'
            : 'no',
      maxPackageLengthM:
        cargo.cargoRequirements?.maxPackageLengthM == null
          ? ''
          : String(cargo.cargoRequirements.maxPackageLengthM),
      confirmed: false,
    },
  });
  const canGenerate =
    prePickup &&
    !blocked &&
    !readiness.isError &&
    !readiness.isFetching &&
    readiness.data?.canIssueCode === true &&
    cooldown === 0;
  return (
    <section
      className="mt-4 space-y-4 rounded-xl border border-[#BDD8C6] bg-[#F6FAF7] p-4 text-sm sm:p-5"
      id={`pickup-${cargo.consignmentId}`}
      aria-label={vt('mc89054249c0f')}
    >
      <h3 className="text-lg font-semibold">{vt('me8d035ac1f9f')}</h3>
      {pickupMode === 'inline' && (
        <ol aria-label={vt('mc0581f6976bc')} className="grid grid-cols-3 gap-2">
          {[
            [
              'Packing',
              cargo.packingVersion ? 'Saved declaration' : 'Review declaration',
            ],
            [
              'Cargo ready',
              cargo.isCargoReady
                ? 'Seller confirmed'
                : prePickup
                  ? 'Confirmation needed'
                  : 'Preparation closed',
            ],
            [
              'Driver handover',
              readiness.data?.codeState === 'VERIFIED'
                ? 'PIN verified'
                : !prePickup
                  ? 'Pickup closed'
                  : cargo.isCargoReady
                    ? 'Check prerequisites'
                    : 'After readiness',
            ],
          ].map(([label, state], index) => (
            <li
              key={label}
              className="rounded-lg border border-[#D7E4DC] bg-white p-3"
            >
              <span className="text-xs font-medium text-[#475D50]">
                {index + 1}. {label}
              </span>
              <strong className="mt-1 block text-xs text-[#165B33] sm:text-sm">
                {state}
              </strong>
            </li>
          ))}
        </ol>
      )}
      {[
        'SELLER_PROFILE_CONFIRMED',
        'SELLER_SHIPMENT_PACKING_CONFIRMED',
      ].includes(cargo.cargoMeasurementSource ?? '') && (
        <p role="status">{vt('m6231e2f0fa34')}</p>
      )}
      <p className="text-sm">
        {vt('m13b2a5c0b939')} {addressLabel(cargo.originDetails ?? {})}
        {vt('me4736224d578')}
      </p>
      {!readValid && <p role="alert">{vt('m953992b72cbe')}</p>}
      {pickupMode === 'link' && prePickup && (
        <Link
          className="font-medium underline"
          href={`${preserveOrdersView(`/orders/${order.orderId}`, ordersBackPath(pickupReturnTo))}#pickup-${encodeURIComponent(cargo.consignmentId)}`}
        >
          {vt('mdce92e8df200')}
        </Link>
      )}
      {pickupMode === 'inline' && (
        <>
          <details
            open={prePickup && !cargo.isCargoReady}
            className="rounded-lg border border-[#D7E4DC] bg-white p-3"
          >
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              {vt('m3b529eaac833')}{' '}
              {cargo.packingVersion
                ? vt('m088328238ed2', { v0: cargo.packingVersion })
                : ''}
            </summary>
            {cargo.packingVersion && (
              <SavedPackingPlan
                cargo={cargo}
                businessId={businessId}
                userId={userId}
              />
            )}
            {!cargo.packingVersion && <p>{vt('mdfd0384591d6')} </p>}
          </details>
          <h4 className="font-semibold">{vt('m9e78b4b10184')}</h4>
          {cargo.isCargoReady && <p role="status">{vt('m974c7d84256e')} </p>}
          {!prePickup && <p role="status">{vt('m246c0dea6131')} </p>}
          {prePickup && !cargo.isCargoReady && (
            <>
              {cargo.version && status === 'PENDING' && (
                <ConsignmentPacking
                  disabled={blocked}
                  userId={userId}
                  cargo={cargo}
                  businessId={businessId}
                  onSaved={onSaved}
                />
              )}
              {cargo.packingVersion && (
                <>
                  {!measuredMode && (
                    <ProfileReadiness
                      key={`${businessId}:${cargo.consignmentId}:${cargo.version}:${cargo.packingVersion}`}
                      cargo={cargo}
                      userId={userId}
                      showSummary={false}
                      businessId={businessId}
                      blocked={blocked}
                      onConfirm={(input) =>
                        operation.run(async (post) => {
                          const result = await post<{
                            id: string;
                            is_cargo_ready: boolean;
                            cargo_measurement_source: string;
                          }>(
                            `/api/v1/consignments/${cargo.consignmentId}/ready`,
                            input,
                          );
                          if (
                            result?.id !== cargo.consignmentId ||
                            result.is_cargo_ready !== true ||
                            ![
                              'SELLER_PROFILE_CONFIRMED',
                              'SELLER_SHIPMENT_PACKING_CONFIRMED',
                            ].includes(result.cargo_measurement_source)
                          )
                            throw Error(
                              'Profile readiness result is unconfirmed. Refresh before another action.',
                            );
                        })
                      }
                      onChangePacking={(input) =>
                        operation.run(async () => {
                          const result = await vtFetch<{
                            consignment_id: string;
                            consignmentVersion: number;
                          }>(
                            `/api/v1/consignments/${cargo.consignmentId}/packing-plan`,
                            { method: 'PUT', body: JSON.stringify(input) },
                          );
                          if (
                            result.data?.consignment_id !==
                              cargo.consignmentId ||
                            result.data.consignmentVersion !==
                              (cargo.version ?? 0) + 1
                          )
                            throw Error(
                              'Packing save is unconfirmed. Refresh before retrying.',
                            );
                        })
                      }
                    />
                  )}
                  <Button
                    className="h-auto max-w-full whitespace-normal"
                    type="button"
                    variant="outline"
                    disabled={blocked}
                    onClick={() => setMeasuredMode((v) => !v)}
                  >
                    {measuredMode ? vt('mbc66ae275f15') : vt('mcc07dd7a6e26')}
                  </Button>
                </>
              )}
              {(!cargo.packingVersion || measuredMode) && (
                <form
                  className="space-y-3 rounded border p-3"
                  onSubmit={readyForm.handleSubmit((values) =>
                    operation.run(async (post) => {
                      const result = await post<{
                        id: string;
                        is_cargo_ready: boolean;
                      }>(`/api/v1/consignments/${cargo.consignmentId}/ready`, {
                        ...readyPayload(values),
                        expectedConsignmentVersion: cargo.version,
                        expectedPackingVersion: cargo.packingVersion,
                      });
                      if (
                        result?.id !== cargo.consignmentId ||
                        result.is_cargo_ready !== true
                      )
                        throw new Error(
                          'Readiness response is incomplete; refresh before retrying.',
                        );
                    }),
                  )}
                >
                  <h4 className="font-semibold">{vt('m3481c378aac1')}</h4>
                  <p className="text-sm">{vt('m9d9280e2cde4')}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ['weightKg', 'Measured weight (kg)'],
                        ['volumeM3', 'Measured volume (m³)'],
                        ['packageCount', 'Actual package count'],
                        ['packageEquivalent', 'Measured package equivalents'],
                        ['requiredBodyType', 'Required body type (optional)'],
                        ['maxPackageLengthM', 'Longest package (m, optional)'],
                      ] as const
                    ).map(([name, label]) => (
                      <label key={name} className="text-sm">
                        {workflowText(label)}
                        <Input
                          aria-label={workflowText(label)}
                          {...readyForm.register(name)}
                          disabled={blocked}
                          inputMode={
                            name === 'requiredBodyType' ? 'text' : 'decimal'
                          }
                          aria-invalid={Boolean(
                            readyForm.formState.errors[name],
                          )}
                        />
                        {readyForm.formState.errors[name] && (
                          <span role="alert">
                            {readyForm.formState.errors[name]?.message}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                  {(
                    [
                      ['refrigeration', 'Refrigeration required'],
                      ['hazmat', 'Hazardous cargo'],
                    ] as const
                  ).map(([name, label]) => (
                    <label key={name} className="block text-sm">
                      {workflowText(label)}
                      <select
                        aria-label={workflowText(label)}
                        className="ml-2 rounded border p-2"
                        {...readyForm.register(name)}
                        disabled={blocked}
                      >
                        <option value="">{vt('m7857cb0bfb1d')}</option>
                        <option value="no">{vt('m1ea442a134b2')}</option>
                        <option value="yes">{vt('m85a39ab345d6')}</option>
                      </select>
                      {readyForm.formState.errors[name] && (
                        <span role="alert">
                          {readyForm.formState.errors[name]?.message}
                        </span>
                      )}
                    </label>
                  ))}
                  <label className="flex gap-2 text-sm">
                    <input
                      type="checkbox"
                      {...readyForm.register('confirmed')}
                      disabled={blocked}
                    />
                    {vt('me6076fdc901e')}
                  </label>
                  {readyForm.formState.errors.confirmed && (
                    <p role="alert">
                      {readyForm.formState.errors.confirmed.message}
                    </p>
                  )}
                  {status === 'PENDING' && !cargo.packingVersion && (
                    <p role="status">{vt('m0b6a56adbd22')}</p>
                  )}
                  <ActionHelp
                    id={`${helpId}-staging`}
                    reasons={[
                      ...holds,
                      ...(status === 'PENDING' && !cargo.packingVersion
                        ? [
                            'Seller: save the complete packing declaration above before confirming cargo readiness.',
                          ]
                        : []),
                      ...(readyForm.formState.isSubmitting && !operation.busy
                        ? [
                            'Checking and saving measured cargo. Wait before submitting again.',
                          ]
                        : []),
                    ]}
                    ready={vt('m7777953e3081')}
                  />
                  <Button
                    aria-describedby={`${helpId}-staging`}
                    disabled={
                      blocked ||
                      readyForm.formState.isSubmitting ||
                      (status === 'PENDING' && !cargo.packingVersion)
                    }
                  >
                    {vt('m463939f0a819')}
                  </Button>
                </form>
              )}
            </>
          )}
          {prePickup && (
            <section
              className="space-y-2 rounded border p-3"
              aria-label={vt('m22e53be07142')}
            >
              <h4 className="font-semibold">{vt('m4efde4807c4a')}</h4>
              <p className="text-sm">{vt('mc24af47daf17')} </p>
              <ul
                className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3 [&>li]:rounded-lg [&>li]:border [&>li]:border-[#D7E4DC] [&>li]:bg-white [&>li]:p-3"
                aria-label={vt('mc3c2fae61695')}
              >
                <li>
                  {vt('mce742e096647')}{' '}
                  {readiness.isFetching
                    ? vt('m0dfe1d63c9d8')
                    : readiness.isError
                      ? vt('mca1844969742')
                      : readiness.data?.cargoReady
                        ? vt('m4aea6c3f31c6')
                        : vt('m72568fba95ec')}
                </li>
                <li>
                  {vt('m4f44ab9578d0')}{' '}
                  {readiness.isFetching
                    ? vt('m0dfe1d63c9d8')
                    : readiness.isError
                      ? vt('mca1844969742')
                      : readiness.data?.quoteState === 'ACCEPTED'
                        ? vt('ma00fb0c50741')
                        : vt('m151aba3085be')}
                </li>
                <li>
                  {vt('mded50bada340')}{' '}
                  {readiness.isFetching
                    ? vt('m0dfe1d63c9d8')
                    : readiness.isError
                      ? vt('mca1844969742')
                      : readiness.data?.assignmentReady
                        ? vt('m9265b83f8de5')
                        : vt('md3557fcf6eb9')}
                </li>
              </ul>
              {readiness.data?.codeState === 'ACTIVE' &&
                !remoteExpired &&
                !code && <p role="status">{vt('mc98122d5b82a')}</p>}
              {(readiness.data?.codeState === 'EXPIRED' || remoteExpired) && (
                <p role="status">{vt('mb1508c5af18b')}</p>
              )}
              {readiness.data?.codeState === 'VERIFIED' && (
                <p role="status">{vt('m2086f13bf6d6')}</p>
              )}
              {readiness.error && (
                <p role="alert">{message(readiness.error)}</p>
              )}
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={readiness.isFetching || operation.busy}
                onClick={() => void readiness.refetch()}
              >
                {vt('ma35987f91a65')}
              </Button>
              {cooldown > 0 && (
                <p
                  role="timer"
                  id={`${helpId}-cooldown`}
                  aria-live="off"
                  className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
                >
                  {vt('m14697e8f81a7')} {cooldown} {vt('m51ffd8cccf49')}{' '}
                  {new Date(
                    Math.max(code?.reissueAt ?? 0, reissueDeadline),
                  ).toLocaleTimeString(vt('mcc1e1f612bb4'))}
                  {vt('m873c2ca0fdb8')}{' '}
                </p>
              )}
              <ActionHelp
                id={`${helpId}-pickup`}
                reasons={pickupReasons}
                ready={vt('mef846835cf10')}
              />
              {readiness.data?.codeState !== 'VERIFIED' && (
                <Button
                  type="button"
                  className="min-h-11 w-full sm:w-auto"
                  aria-describedby={`${helpId}-pickup${cooldown > 0 ? ` ${helpId}-cooldown` : ''}`}
                  disabled={!canGenerate}
                  onClick={() => {
                    if (!canGenerate) return;
                    void operation.run(async (post) => {
                      const r = issuedPickupSchema.parse(
                        await post<unknown>(
                          `/api/v1/consignments/${cargo.consignmentId}/pickup-code`,
                        ),
                      );
                      if (r.tripId !== readiness.data?.tripId)
                        throw Error(
                          'Pickup assignment changed. Refresh before another action.',
                        );
                      const now = Date.now();
                      setClock(now);
                      setCode({
                        code: r.code,
                        expiresAt: pickupDeadline(
                          r.expiresAt,
                          r.serverNow,
                          now,
                        ),
                        reissueAt: pickupDeadline(
                          r.reissueAt,
                          r.serverNow,
                          now,
                        ),
                        tripId: r.tripId,
                        challengeId: r.challengeId,
                        readinessSequenceAtIssue: readinessReadsRef.current,
                      });
                    });
                  }}
                >
                  {code || readiness.data?.challengeId
                    ? vt('m6a7f2623032c')
                    : vt('m7f2b9eb03e74')}
                </Button>
              )}
              {readValid &&
                !readiness.isFetching &&
                !readiness.isError &&
                code &&
                readiness.data?.codeState === 'ACTIVE' &&
                readiness.data.challengeId === code.challengeId &&
                clock < code.expiresAt && (
                  <p
                    role="status"
                    className="rounded-xl border border-[#BDD8C6] bg-[#EAF4EE] p-4"
                  >
                    {vt('maa15592773a9')}{' '}
                    <strong className="block py-2 font-mono text-3xl tracking-[0.2em]">
                      {code.code}
                    </strong>{' '}
                    {vt('mfdcf83e9c716')}{' '}
                    {Math.ceil((code.expiresAt - clock) / 1000)}{' '}
                    {vt('m0ff58bde9ee2')}{' '}
                  </p>
                )}
            </section>
          )}
        </>
      )}
      <details
        open={Boolean(cargo.sellerDispatch)}
        className="rounded-lg border border-[#D7E4DC] bg-white p-3"
      >
        <summary className="min-h-11 cursor-pointer py-3 font-medium">
          {vt('mfebbf322b413')}{' '}
        </summary>
        <SellerManagedDelivery
          cargo={cargo}
          order={order}
          userId={userId}
          businessId={businessId}
          blocked={blocked}
          holds={holds}
          operation={operation}
        />
      </details>
      {!readValid && !operation.uncertain && (
        <Button
          type="button"
          variant="outline"
          disabled={operation.busy}
          onClick={() => void operation.reconcile()}
        >
          {vt('m61e9cb20808d')}
        </Button>
      )}
      <Feedback operation={operation} />
    </section>
  );
}
function SellerManagedDelivery({
  cargo,
  order,
  userId,
  businessId,
  blocked,
  holds,
  operation,
}: {
  cargo: SupplierConsignment;
  order: AggregateOrder;
  userId: string;
  businessId: string;
  blocked: boolean;
  holds: string[];
  operation: ReturnType<typeof useFulfilmentWrite>;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const helpId = useId();
  const status = cargo.backendStatus ?? String(cargo.status).toUpperCase();
  const eligible =
    (status === 'READY' || status === 'READY_FOR_DISPATCH') &&
    cargo.isCargoReady === true &&
    !cargo.tripId &&
    !cargo.sellerDispatch;
  const settings = useQuery({
    queryKey: ['vendor', 'self-dispatch-setting', userId, businessId],
    enabled: eligible,
    retry: false,
    queryFn: async () => {
      const [business, me] = await Promise.all([
        vtFetch<{ id: string; self_dispatch_enabled: boolean }>(
          `/api/v1/businesses/${businessId}`,
        ),
        vtFetch<{ businesses: { id: string; role: string }[] }>('/api/v1/me'),
      ]);
      if (
        business.data?.id !== businessId ||
        typeof business.data.self_dispatch_enabled !== 'boolean'
      )
        throw new Error('Self-dispatch setting could not be verified.');
      return {
        enabled: business.data.self_dispatch_enabled,
        owner: me.data.businesses.some(
          (b) => b.id === businessId && b.role === 'OWNER',
        ),
      };
    },
  });
  const dispatchForm = useForm<
    SelfDispatchValues,
    unknown,
    z.output<typeof selfDispatchFormSchema>
  >({
    resolver: zodResolver(selfDispatchFormSchema),
    defaultValues: {
      vehicleRegistration: '',
      driverName: '',
      driverPhoneE164: '',
      confirmed: false,
    },
  });
  const proofForm = useForm<SellerProofValues>({
    resolver: zodResolver(sellerProofSchema),
    defaultValues: { proofReference: '', receiverName: '', confirmed: false },
  });
  const dispatch = cargo.sellerDispatch;
  return (
    <section
      className="space-y-3 rounded border p-3"
      aria-label={vt('m5fb3495a9f19')}
    >
      <h4 className="font-semibold">{vt('m5fb3495a9f19')}</h4>
      <p className="text-sm">{vt('me3bf4d60b1a3')}</p>
      {eligible && (
        <>
          {settings.error && <p role="alert">{message(settings.error)}</p>}
          <ActionHelp
            id={`${helpId}-setting`}
            reasons={[
              ...holds,
              ...(settings.isFetching
                ? [
                    'Checking the seller self-dispatch setting and your business role. Wait for the result.',
                  ]
                : []),
              ...(settings.isError
                ? [
                    'The seller self-dispatch setting or access could not be verified. Refresh the setting; ask an active business owner if access is denied.',
                  ]
                : []),
            ]}
            ready={
              settings.data?.owner ? vt('ma16bf809e175') : vt('m5ee1b0ee34dc')
            }
          />
          {settings.data && !settings.data.enabled && (
            <p>{vt('mfffcc637826f')}</p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={settings.isFetching || blocked}
            onClick={() => void settings.refetch()}
          >
            {vt('mee84d404fa88')}
          </Button>
          {settings.data?.owner && (
            <Button
              type="button"
              disabled={blocked || settings.isError || settings.isFetching}
              aria-describedby={`${helpId}-setting`}
              onClick={() =>
                void operation.run(async (post) => {
                  const r = await post<{
                    businessId: string;
                    enabled: boolean;
                  }>(
                    `/api/v1/businesses/${businessId}/self-dispatch-settings`,
                    { enabled: !settings.data!.enabled },
                  );
                  if (
                    r.businessId !== businessId ||
                    typeof r.enabled !== 'boolean'
                  )
                    throw new Error('Setting response is incomplete.');
                  await settings.refetch();
                })
              }
            >
              {settings.data.enabled
                ? vt('mad0ed217dcd9')
                : vt('mf88b1aca3e10')}
            </Button>
          )}
          {settings.data?.enabled && (
            <form
              className="space-y-3"
              onSubmit={dispatchForm.handleSubmit((values) =>
                operation.run(async (post) => {
                  const payload = {
                    vehicleRegistration: values.vehicleRegistration,
                    driverName: values.driverName,
                    driverPhoneE164: values.driverPhoneE164,
                  };
                  const r = await post<{
                    consignment_id: string;
                    status: string;
                  }>(
                    `/api/v1/consignments/${cargo.consignmentId}/self-dispatch`,
                    payload,
                  );
                  if (
                    r?.consignment_id !== cargo.consignmentId ||
                    r.status !== 'IN_TRANSIT'
                  )
                    throw new Error(
                      'Dispatch response is incomplete. Refresh before retrying.',
                    );
                }),
              )}
            >
              <p className="text-sm">
                {vt('m7dfa4cac2ebd')} {order.status.replaceAll('_', ' ')}
                {vt('m8b654f1f7edf')}
              </p>
              {(
                [
                  [
                    'vehicleRegistration',
                    'Seller-declared vehicle registration',
                  ],
                  ['driverName', 'Seller-declared Driver name'],
                  ['driverPhoneE164', 'Driver phone (E.164 or Indian mobile)'],
                ] as const
              ).map(([name, label]) => (
                <label className="block text-sm" key={name}>
                  {workflowText(label)}
                  <Input
                    aria-label={workflowText(label)}
                    {...dispatchForm.register(name)}
                    disabled={
                      blocked || settings.isError || settings.isFetching
                    }
                  />
                  {dispatchForm.formState.errors[name] && (
                    <span role="alert">
                      {dispatchForm.formState.errors[name]?.message}
                    </span>
                  )}
                </label>
              ))}
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  {...dispatchForm.register('confirmed')}
                  disabled={blocked}
                />
                {vt('ma86717a44d9e')}
              </label>
              {dispatchForm.formState.errors.confirmed && (
                <p role="alert">
                  {dispatchForm.formState.errors.confirmed.message}
                </p>
              )}
              <Button
                aria-describedby={`${helpId}-dispatch`}
                disabled={
                  blocked ||
                  settings.isError ||
                  settings.isFetching ||
                  dispatchForm.formState.isSubmitting
                }
              >
                {vt('m5813cb255fd1')}
              </Button>
              <ActionHelp
                id={`${helpId}-dispatch`}
                reasons={[
                  ...holds,
                  ...(settings.isError || settings.isFetching
                    ? [
                        'Wait for a successful current self-dispatch setting read, or use Refresh self-dispatch setting.',
                      ]
                    : []),
                  ...(dispatchForm.formState.isSubmitting && !operation.busy
                    ? [
                        'Checking seller transport details. Wait before submitting again.',
                      ]
                    : []),
                ]}
                ready={vt('me11945ddac06')}
              />
            </form>
          )}
        </>
      )}
      {dispatch && (
        <>
          <p className="text-sm">
            {vt('m9de3aabfb9a6')}{' '}
            {String(dispatch.status ?? 'UNKNOWN').replaceAll('_', ' ')} ·{' '}
            {dispatch.vehicleRegistration ??
              dispatch.vehicle_registration ??
              vt('m0457f19a79c3')}{' '}
            ·{' '}
            {dispatch.driverName ?? dispatch.driver_name ?? vt('m97d539656e7a')}
          </p>
          {String(dispatch.status).toUpperCase() === 'IN_TRANSIT' && (
            <form
              className="space-y-3"
              onSubmit={proofForm.handleSubmit((values) =>
                operation.run(async (post) => {
                  const payload = {
                    proofReference: values.proofReference,
                    receiverName: values.receiverName,
                  };
                  const r = await post<{
                    consignment_id: string;
                    status: string;
                  }>(
                    `/api/v1/consignments/${cargo.consignmentId}/self-dispatch/submit-delivery`,
                    payload,
                  );
                  if (
                    r?.consignment_id !== cargo.consignmentId ||
                    r.status !== 'DELIVERY_PENDING_CONFIRMATION'
                  )
                    throw new Error(
                      'Proof response is incomplete. Refresh before retrying.',
                    );
                }),
              )}
            >
              <p className="text-sm">{vt('mae2a9f9fb778')}</p>
              <label className="block text-sm">
                {vt('m1cddc6c6105b')}
                <Input
                  {...proofForm.register('proofReference')}
                  disabled={blocked}
                />
                {proofForm.formState.errors.proofReference && (
                  <span role="alert">
                    {proofForm.formState.errors.proofReference.message}
                  </span>
                )}
              </label>
              <label className="block text-sm">
                {vt('m69083b7fe01a')}
                <Input
                  {...proofForm.register('receiverName')}
                  disabled={blocked}
                />
                {proofForm.formState.errors.receiverName && (
                  <span role="alert">
                    {proofForm.formState.errors.receiverName.message}
                  </span>
                )}
              </label>
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  {...proofForm.register('confirmed')}
                  disabled={blocked}
                />
                {vt('m9150c8b61e7f')}
              </label>
              {proofForm.formState.errors.confirmed && (
                <p role="alert">
                  {proofForm.formState.errors.confirmed.message}
                </p>
              )}
              <ActionHelp
                id={`${helpId}-proof`}
                reasons={holds}
                ready={vt('m4ac3f02e45ee')}
              />
              <Button
                aria-describedby={`${helpId}-proof`}
                disabled={blocked || proofForm.formState.isSubmitting}
              >
                {vt('m098591d927ea')}
              </Button>
            </form>
          )}
          {String(dispatch.status).toUpperCase() ===
            'DELIVERY_PENDING_CONFIRMATION' && <p>{vt('me22d94a45796')}</p>}
        </>
      )}
      {!eligible && !dispatch && (
        <p className="text-sm">
          {cargo.tripId
            ? vt('m1a57d7672572')
            : !cargo.isCargoReady
              ? vt('m9a930c3823fa')
              : vt('ma4b97fd2d8a6', { v0: status.replaceAll('_', ' ') })}
        </p>
      )}
    </section>
  );
}
const buyerSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the six-digit email code.'),
  received: z
    .boolean()
    .refine(
      Boolean,
      'Confirm you actually received this consignment and reviewed the seller proof.',
    ),
});

function BuyerReceipt(props: Props) {
  return props.cargo.sellerDispatch ? (
    <SellerBuyerReceipt {...props} />
  ) : (
    <CarrierBuyerReceipt {...props} />
  );
}
function CarrierBuyerReceipt({
  cargo,
  order,
  onSaved,
  readValid,
  onReceiptBlockedChange,
}: Props) {
  const vt = useWorkflowMessages();

  const operation = useFulfilmentWrite(onSaved, readValid),
    helpId = useId();
  const [pin, setPin] = useState<{
      code: string;
      expiresAt: number;
      challengeId?: string;
    } | null>(null),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!pin && !cargo.deliveryCodeState) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (pin && time >= pin.expiresAt) setPin(null);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pin, cargo.deliveryCodeState]);
  useEffect(() => {
    onReceiptBlockedChange?.(operation.busy || operation.uncertain);
    return () => onReceiptBlockedChange?.(false);
  }, [operation.busy, operation.uncertain, onReceiptBlockedChange]);
  const timing = cargo.deliveryCodeState;
  const reissueAt = timing ? deliveryCodeDeadline(timing, 'reissueAt') : 0;
  const cooldown = Math.max(0, Math.ceil((reissueAt - now) / 1000));
  const serverExpiresAt = timing
    ? deliveryCodeDeadline(timing, 'expiresAt')
    : undefined;
  const verified = Boolean(
    cargo.deliveryReceiptVerifiedAt || timing?.codeState === 'VERIFIED',
  );
  const activeTiming =
    timing?.codeState === 'ACTIVE' &&
    serverExpiresAt !== undefined &&
    now < serverExpiresAt;
  const resolved = receiptTrip(order, cargo),
    tripId = resolved.state === 'RESOLVED' ? resolved.tripId : null;
  const timingMatches =
    timing === undefined ||
    Boolean(
      timing &&
      timing.tripId === tripId &&
      timing.codeState === 'ACTIVE' &&
      timing.challengeId === pin?.challengeId,
    );
  const status = String(cargo.backendStatus ?? cargo.status).toUpperCase();
  if (status === 'DELIVERED')
    return (
      <section aria-label={vt('m5afad69ff947')}>
        <h3>{vt('m31d4716b5598')}</h3>
        <p>
          {cargo.deliveryReceiptVerifiedAt
            ? vt('mabca5141aa08')
            : vt('ma03319f27ad0')}{' '}
          {vt('m27eaf29c82b4')}{' '}
        </p>
      </section>
    );
  if (status !== 'DELIVERY_PENDING_CONFIRMATION') return null;

  if (!tripId) return <p role="status">{receiptAssignmentHelp}</p>;
  const blocked = operation.busy || operation.uncertain || !readValid;
  return (
    <section
      aria-label={vt('md5116a721bca')}
      className="mt-4 space-y-4 rounded-xl border border-[#BDD8C6] bg-[#F6FAF7] p-4 break-words sm:p-5"
    >
      <div className="space-y-1 border-b border-[#D7E4DC] pb-4">
        <p className="text-xs font-medium text-[#475D50]">
          {vt('ma7843ceecda1')}{' '}
        </p>
        <h3 className="text-lg font-semibold">
          {cargo.supplierName || vt('m01498fa31d5a')} ·{' '}
          {cargo.destinationLocation || vt('m730f66958d23')}
        </h3>
        <p className="text-sm text-[#475D50]">
          {vt('mead0a1f8a3d5')} {order.buyerBusinessName || vt('m380895020556')}
        </p>
        <p className="text-sm font-medium">
          {cargo.consignmentReference ||
            vt('m4f84df644413', { v0: cargo.consignmentId.slice(-8) })}
        </p>
        <p className="text-sm">
          {addressLabel(
            cargo.destinationDetails ?? { city: cargo.destinationLocation },
          )}
        </p>
      </div>
      <div className="rounded-lg border border-[#D7E4DC] bg-white p-3 text-sm">
        <strong>
          {verified
            ? vt('m1689a7d3cd44')
            : cargo.deliveryReceiptReady === true
              ? vt('mdd2156bb88de')
              : vt('m2eb8ee4540c7')}
        </strong>
        <p className="mt-1 text-[#475D50]">
          {cargo.deliveryReceiptReady === true
            ? vt('mf3a437b067ab')
            : vt('m08faeb16aacf')}
        </p>
      </div>
      <p className="text-sm">{vt('m1cf565bd54c1')} </p>
      <details className="rounded-lg border border-[#D7E4DC] bg-white px-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">
          {vt('m8ce99648f3c2')}{' '}
        </summary>
        <div className="space-y-2 pb-3">
          <p className="break-all">
            {vt('m8c07f3f2b15b')} {cargo.consignmentId}
          </p>
          <p className="break-all">
            {vt('m9be178acd951')} {cargo.tripRef || tripId}
          </p>
          <p>{vt('m2c6558958618')} </p>
          <p>{vt('m7a4fe0ed4107')} </p>
        </div>
      </details>
      <ActionHelp
        id={helpId}
        reasons={holdReasons(operation, readValid)}
        ready={vt('m41db854172a1')}
      />
      {verified ? (
        <p role="status">
          {vt('m53f08baffc7c')}{' '}
          {cargo.deliveryReceiptVerifiedAt
            ? vt('mc3291d1d507a', { v0: cargo.deliveryReceiptVerifiedAt })
            : ''}
          {vt('m7210af5967b1')}{' '}
        </p>
      ) : (
        <>
          {cargo.deliveryReceiptReady !== true && (
            <p role="status">{vt('m181e2a4e907f')}</p>
          )}
          <Button
            type="button"
            className="min-h-11 w-full whitespace-normal sm:w-auto"
            aria-describedby={`${helpId}${cooldown > 0 ? ` ${helpId}-cooldown` : ''}`}
            disabled={
              blocked || cargo.deliveryReceiptReady !== true || cooldown > 0
            }
            onClick={() =>
              void operation.run(async (post) => {
                const r = await post<{
                  code: string;
                  expiresInSeconds: number;
                  challengeId?: string;
                  tripId?: string;
                  consignmentId?: string;
                }>(
                  `/api/v1/trips/${tripId}/consignments/${cargo.consignmentId}/delivery-code`,
                  {},
                );
                if (
                  (r.tripId !== undefined && r.tripId !== tripId) ||
                  (r.consignmentId !== undefined &&
                    r.consignmentId !== cargo.consignmentId) ||
                  !/^\d{6}$/.test(r.code ?? '') ||
                  !Number.isFinite(r.expiresInSeconds) ||
                  r.expiresInSeconds <= 0 ||
                  r.expiresInSeconds > 300
                )
                  throw new Error('Delivery PIN response is incomplete.');
                const time = Date.now();
                setNow(time);
                setPin({
                  code: r.code,
                  expiresAt: time + r.expiresInSeconds * 1000,
                  challengeId: r.challengeId,
                });
              })
            }
          >
            {pin || timing ? vt('m163ac54c6183') : vt('mf4fc60071c4f')}
          </Button>
          {cooldown > 0 && (
            <p
              role="timer"
              id={`${helpId}-cooldown`}
              aria-live="off"
              className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
            >
              {vt('m17afc09cb8aa')} {cooldown} {vt('ma45b9e4c6f3e')}{' '}
            </p>
          )}
          {activeTiming && (!pin || !timingMatches) && (
            <p role="status" className="text-sm">
              {vt('mb18dec106ce9')}{' '}
            </p>
          )}
          {timing &&
            (timing.codeState === 'EXPIRED' ||
              (serverExpiresAt !== undefined && now >= serverExpiresAt)) && (
              <p role="status" className="text-sm">
                {vt('m282fd04e183f')}{' '}
              </p>
            )}
          {timing?.codeState === 'EXHAUSTED' && (
            <p role="status" className="text-sm">
              {vt('m34a29b872c16')}{' '}
            </p>
          )}
          {timing?.codeState === 'REVOKED' && (
            <p role="status" className="text-sm">
              {vt('ma842b440a1f6')}{' '}
            </p>
          )}
          {timing === undefined && (
            <p className="text-xs text-[#475D50]">{vt('me5c8347b1a4f')} </p>
          )}
          {readValid &&
            !operation.busy &&
            !operation.uncertain &&
            cargo.deliveryReceiptReady === true &&
            !verified &&
            timingMatches &&
            pin &&
            now < Math.min(pin.expiresAt, serverExpiresAt ?? Infinity) && (
              <div
                aria-label={vt('m929b81bec055')}
                className="rounded-xl border border-[#BDD8C6] bg-white p-4"
              >
                <p className="text-sm font-medium">{vt('mc30a84cdd836')} </p>
                <strong className="my-3 block font-mono text-3xl tracking-[0.2em]">
                  {pin.code}
                </strong>
                <p role="timer" aria-live="off" className="text-sm">
                  {vt('mde9967524f05')}{' '}
                  {Math.ceil(
                    (Math.min(pin.expiresAt, serverExpiresAt ?? Infinity) -
                      now) /
                      1000,
                  )}{' '}
                  {vt('m5d992667f707')}{' '}
                </p>
              </div>
            )}
        </>
      )}
      <Button
        type="button"
        className="min-h-11 max-w-full whitespace-normal"
        variant="outline"
        disabled={operation.busy}
        onClick={() => void operation.reconcile()}
      >
        {vt('m65adb41dbe0b')}
      </Button>
      <Feedback operation={operation} />
    </section>
  );
}
function SellerBuyerReceipt({
  cargo,
  onSaved,
  readValid,
  onReceiptBlockedChange,
}: Props) {
  const vt = useWorkflowMessages();

  const helpId = useId(),
    operation = useFulfilmentWrite(onSaved, readValid),
    dispatch = cargo.sellerDispatch!;
  const [challenge, setChallenge] = useState<{
      id: string;
      expiresAt: number;
      verified: boolean;
    } | null>(null),
    [expiryNotice, setExpiryNotice] = useState('');
  const allowed = useRef(false);
  useLayoutEffect(() => {
    allowed.current =
      readValid &&
      String(dispatch.status).toUpperCase() === 'DELIVERY_PENDING_CONFIRMATION';
    return () => {
      allowed.current = false;
    };
  }, [readValid, dispatch.status]);
  function assertAllowed(expires?: number) {
    if (!allowed.current)
      throw new Error(
        'Delivery prerequisites changed. Refresh before confirming receipt.',
      );
    if (expires !== undefined && Date.now() >= expires)
      throw new Error('This email confirmation expired. Request a new code.');
  }
  const form = useForm<z.infer<typeof buyerSchema>>({
      resolver: zodResolver(buyerSchema),
      defaultValues: { code: '', received: false },
    }),
    reset = form.reset;
  useEffect(() => {
    onReceiptBlockedChange?.(operation.busy || operation.uncertain);
    return () => onReceiptBlockedChange?.(false);
  }, [operation.busy, operation.uncertain, onReceiptBlockedChange]);
  const challengeId = challenge?.id,
    expiry = challenge?.expiresAt;
  useEffect(() => {
    if (!challengeId || !expiry) return;
    const timer = window.setTimeout(
      () => {
        setChallenge(null);
        reset();
        setExpiryNotice(
          'This email confirmation expired. Request a new code for this delivery.',
        );
      },
      Math.max(0, expiry - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [challengeId, expiry, reset]);
  if (String(dispatch.status).toUpperCase() !== 'DELIVERY_PENDING_CONFIRMATION')
    return null;
  const blocked = operation.busy || operation.uncertain || !readValid;
  return (
    <section
      aria-label={vt('m5a5e9bcc44bd')}
      className="mt-4 space-y-3 rounded border p-4"
    >
      <h3 className="font-semibold">{vt('m1c6a88c77867')}</h3>
      <ActionHelp
        id={helpId}
        reasons={holdReasons(operation, readValid)}
        ready={vt('m6ad2dcfda156')}
      />
      <p>
        {vt('m867fe511457e')}{' '}
        {dispatch.proofReference ??
          dispatch.proof_reference ??
          vt('m6827bbced6ba')}{' '}
        {vt('ma1cfaff7875d')}{' '}
        {dispatch.receiverName ?? dispatch.receiver_name ?? vt('m83da3d029b50')}
        {vt('me02ee8611c54')}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={blocked}
        aria-describedby={helpId}
        onClick={() =>
          void operation.run(async (post) => {
            assertAllowed();
            const r = await post<{
              confirmationId: string;
              expiresInSeconds: number;
              resourceId: string;
              action?: string;
            }>('/api/v1/action-confirmations', {
              action: 'CONFIRM_DELIVERY',
              resourceId: cargo.consignmentId,
            });
            if (
              !isValidUuid(r.confirmationId) ||
              r.resourceId !== cargo.consignmentId ||
              (r.action !== undefined && r.action !== 'CONFIRM_DELIVERY') ||
              !Number.isFinite(r.expiresInSeconds) ||
              r.expiresInSeconds <= 0 ||
              r.expiresInSeconds > 300
            )
              throw new Error('Email confirmation response is incomplete.');
            setExpiryNotice('');
            setChallenge({
              id: r.confirmationId,
              expiresAt: Date.now() + r.expiresInSeconds * 1000,
              verified: false,
            });
            form.reset();
          })
        }
      >
        {vt('m6a0e183db616')}
      </Button>
      {expiryNotice && <p role="status">{expiryNotice}</p>}
      {challenge && (
        <form
          className="space-y-3"
          onSubmit={(event) =>
            void form.handleSubmit((values) =>
              operation.run(async (post) => {
                assertAllowed(challenge.expiresAt);
                if (!challenge.verified) {
                  const r = await post<{ verified: boolean }>(
                    `/api/v1/action-confirmations/${challenge.id}/verify`,
                    { code: values.code },
                  );
                  if (r.verified !== true)
                    throw new Error('Email code could not be verified.');
                  setChallenge((c) => (c ? { ...c, verified: true } : null));
                }
                assertAllowed(challenge.expiresAt);
                const r = await post<{
                  consignment_id?: string;
                  status?: string;
                }>(
                  `/api/v1/consignments/${cargo.consignmentId}/self-dispatch/confirm-delivery`,
                  { confirmationId: challenge.id },
                );
                if (
                  r?.consignment_id !== cargo.consignmentId ||
                  r.status !== 'DELIVERED'
                )
                  throw new Error(
                    'Delivery confirmation response is incomplete. Refresh before retrying.',
                  );
              }),
            )(event)
          }
        >
          <p>{vt('mf87662b0d0a3')}</p>
          <label className="block text-sm">
            {vt('m7cbdd7adb3ac')}
            <Input
              {...form.register('code')}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              disabled={blocked}
              readOnly={challenge.verified}
            />
            {form.formState.errors.code && (
              <span role="alert">{form.formState.errors.code.message}</span>
            )}
          </label>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              {...form.register('received')}
              disabled={blocked}
            />
            {vt('m768b371d2adc')}
          </label>
          {form.formState.errors.received && (
            <p role="alert">{form.formState.errors.received.message}</p>
          )}
          <Button
            aria-describedby={helpId}
            disabled={blocked || form.formState.isSubmitting}
          >
            {challenge.verified ? vt('ma14bf1eaca5e') : vt('meb6a7ffb7ce7')}
          </Button>
        </form>
      )}
      <Feedback operation={operation} />
    </section>
  );
}
