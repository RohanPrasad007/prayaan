'use client';

import {
  receiptTrip,
  receiptAssignmentHelp,
  receiptOperationIdentity,
} from '../receipt-trip';
import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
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
  onSaved: () => Promise<void>;
  onReceiptBlockedChange?: (blocked: boolean) => void;
}
function message(error: unknown) {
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
  return (
    <>
      {operation.uncertain && (
        <Button
          type="button"
          variant="outline"
          disabled={operation.busy}
          onClick={() => void operation.reconcile()}
        >
          Refresh current order state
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
  const { cargo, businessId, canSell, canBuy, userId } = props;
  if (!isValidUuid(cargo.consignmentId) || !userId || !businessId) return null;
  if (canSell && cargo.supplierId === businessId)
    return (
      <SellerFulfilment
        key={`${userId}:${businessId}:${cargo.consignmentId}:${cargo.version}`}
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
    return (
      <p role="status">
        Selling capability is required to manage this cargo. Ask the business
        owner to review access.
      </p>
    );
  if (props.order.buyerId === businessId)
    return (
      <p role="status">
        {canBuy
          ? 'Seller is preparing this consignment. Receipt actions become available after a carrier assignment or seller-managed dispatch is recorded.'
          : 'Buying capability is required for buyer receipt actions.'}
      </p>
    );
  return null;
}
function SellerFulfilment({
  cargo,
  order,
  userId,
  businessId,
  readValid,
  onSaved,
  pickupMode = 'inline',
}: Props) {
  const [clock, setClock] = useState(Date.now()),
    [code, setCode] = useState<{
      code: string;
      expiresAt: number;
      reissueAt: number;
      tripId: string;
      challengeId: string;
    } | null>(null);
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
      return result.data;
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
          (readiness.data.codeState !== 'ACTIVE' ||
            readiness.data.tripId !== code.tripId ||
            readiness.data.challengeId !== code.challengeId)))
    )
      setCode(null);
  }, [code, prePickup, clock, readiness.isFetching, readiness.data]);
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
    ...(cooldown > 0
      ? [
          `A new pickup PIN can be requested in ${cooldown} seconds (after ${new Date(Math.max(code?.reissueAt ?? 0, reissueDeadline)).toLocaleTimeString('en-IN')}). Use the existing unexpired code only with the on-site assigned Driver.`,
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
      className="mt-4 space-y-4 border-t pt-4"
      id={`pickup-${cargo.consignmentId}`}
      aria-label="Prepare & hand over cargo"
    >
      <h3 className="font-semibold">Prepare &amp; hand over cargo</h3>
      {[
        'SELLER_PROFILE_CONFIRMED',
        'SELLER_SHIPMENT_PACKING_CONFIRMED',
      ].includes(cargo.cargoMeasurementSource ?? '') && (
        <p role="status">
          Seller-confirmed profile allowances. Commercial quantities are
          unchanged; Driver scale measurements remain separate.
        </p>
      )}
      <p className="text-sm">
        Booked pickup: {addressLabel(cargo.originDetails ?? {})}. Gate changes
        require the approved Gate reviews workflow; staging does not move the
        booked address.
      </p>
      {!readValid && (
        <p role="alert">
          Current order state is not confirmed. Refresh before sending another
          action.
        </p>
      )}
      {pickupMode === 'link' && prePickup && (
        <Link
          className="font-medium underline"
          href={`/orders/${order.orderId}#pickup-${cargo.consignmentId}`}
        >
          Prepare &amp; hand over cargo on Order Details
        </Link>
      )}
      {pickupMode === 'inline' && (
        <>
          <h4 className="font-semibold">1. Review packing</h4>
          {cargo.packingVersion && (
            <SavedPackingPlan
              cargo={cargo}
              businessId={businessId}
              userId={userId}
            />
          )}
          {!cargo.packingVersion && (
            <p>
              No saved packing version is confirmed. Review or save the allowed
              declaration below; no physical totals are invented.
            </p>
          )}
          <h4 className="font-semibold">2. Confirm ready</h4>
          {cargo.isCargoReady && (
            <p role="status">
              ✓ Cargo staged and ready at the booked pickup gate.
              Packing/readiness is recorded; this is not Driver pickup
              confirmation.
            </p>
          )}
          {!prePickup && (
            <p role="status">
              Pickup preparation is closed for the current consignment state.
              Existing delivery and receipt records remain below.
            </p>
          )}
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
                    {measuredMode
                      ? 'Hide manual measured totals'
                      : 'Use actual measured totals instead (legacy capacity units)'}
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
                  <h4 className="font-semibold">
                    Record final measured cargo at the loading bay
                  </h4>
                  <p className="text-sm">
                    Complete the saved packing declaration first. Enter actual
                    totals; no weights, volume or package measurements are
                    inferred.
                  </p>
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
                        {label}
                        <Input
                          aria-label={label}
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
                      {label}
                      <select
                        aria-label={label}
                        className="ml-2 rounded border p-2"
                        {...readyForm.register(name)}
                        disabled={blocked}
                      >
                        <option value="">Choose the actual requirement</option>
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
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
                    I measured this cargo and staged it at the exact booked
                    pickup gate.
                  </label>
                  {readyForm.formState.errors.confirmed && (
                    <p role="alert">
                      {readyForm.formState.errors.confirmed.message}
                    </p>
                  )}
                  {status === 'PENDING' && !cargo.packingVersion && (
                    <p role="status">
                      Save the packing declaration above before confirming cargo
                      readiness.
                    </p>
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
                    ready="Seller: enter positive measured weight, volume and package equivalents, a positive whole package count, the actual refrigeration/hazard requirements, then confirm the booked gate. Submit to see any field errors; no measurements are inferred."
                  />
                  <Button
                    aria-describedby={`${helpId}-staging`}
                    disabled={
                      blocked ||
                      readyForm.formState.isSubmitting ||
                      (status === 'PENDING' && !cargo.packingVersion)
                    }
                  >
                    Confirm cargo staged and ready
                  </Button>
                </form>
              )}
            </>
          )}
          {prePickup && (
            <section
              className="space-y-2 rounded border p-3"
              aria-label="Carrier pickup PIN"
            >
              <h4 className="font-semibold">3. Generate Driver pickup PIN</h4>
              <p className="text-sm">
                Generate only for the on-site assigned Driver after cargo and
                all required freight are ready. The PIN expires in five minutes,
                is reissued no faster than once a minute, and is shared in
                person; no PIN is sent by email or SMS.
              </p>
              <ul
                className="list-inside list-disc text-sm"
                aria-label="Pickup prerequisites"
              >
                <li>
                  Cargo staging:{' '}
                  {readiness.isFetching
                    ? 'Checking'
                    : readiness.isError
                      ? 'Unavailable'
                      : readiness.data?.cargoReady
                        ? 'Seller confirmed'
                        : 'Seller must confirm ready'}
                </li>
                <li>
                  Freight:{' '}
                  {readiness.isFetching
                    ? 'Checking'
                    : readiness.isError
                      ? 'Unavailable'
                      : readiness.data?.quoteState === 'ACCEPTED'
                        ? 'Accepted'
                        : 'Buyer action required'}
                </li>
                <li>
                  Fleet assignment:{' '}
                  {readiness.isFetching
                    ? 'Checking'
                    : readiness.isError
                      ? 'Unavailable'
                      : readiness.data?.assignmentReady
                        ? 'Assignment recorded; acknowledgement and loading remain separate'
                        : 'Fleet action required'}
                </li>
              </ul>
              {readiness.data?.codeState === 'ACTIVE' &&
                !remoteExpired &&
                !code && (
                  <p role="status">
                    A pickup PIN is active, but its secret is not stored in this
                    browser. Use the previously obtained PIN or explicitly
                    reissue after the cooldown; reload never issues one.
                  </p>
                )}
              {(readiness.data?.codeState === 'EXPIRED' || remoteExpired) && (
                <p role="status">
                  The previous pickup PIN expired. Refresh prerequisites before
                  explicitly generating a new PIN.
                </p>
              )}
              {readiness.data?.codeState === 'VERIFIED' && (
                <p role="status">
                  Pickup PIN verified by the current Driver. Continue loading;
                  do not issue another PIN.
                </p>
              )}
              {readiness.error && (
                <p role="alert">{message(readiness.error)}</p>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={readiness.isFetching || operation.busy}
                onClick={() => void readiness.refetch()}
              >
                Refresh pickup prerequisites
              </Button>
              <ActionHelp
                id={`${helpId}-pickup`}
                reasons={pickupReasons}
                ready="Seller: pickup prerequisites are currently confirmed. Generate a PIN only for the on-site assigned Driver; the server checks again on issuance."
              />
              <Button
                type="button"
                aria-describedby={`${helpId}-pickup`}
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
                      expiresAt: pickupDeadline(r.expiresAt, r.serverNow, now),
                      reissueAt: pickupDeadline(r.reissueAt, r.serverNow, now),
                      tripId: r.tripId,
                      challengeId: r.challengeId,
                    });
                  });
                }}
              >
                {code || readiness.data?.challengeId
                  ? 'Reissue Driver pickup PIN'
                  : 'Generate Driver pickup PIN'}
              </Button>
              {readValid &&
                !readiness.isFetching &&
                !readiness.isError &&
                code &&
                readiness.data?.codeState === 'ACTIVE' &&
                readiness.data.challengeId === code.challengeId &&
                clock < code.expiresAt && (
                  <p role="status">
                    Driver pickup PIN:{' '}
                    <strong className="font-mono text-lg">{code.code}</strong> ·
                    expires in {Math.ceil((code.expiresAt - clock) / 1000)}{' '}
                    seconds. Never paste this code into a public task or
                    screenshot.
                  </p>
                )}
            </section>
          )}
        </>
      )}
      <SellerManagedDelivery
        cargo={cargo}
        order={order}
        userId={userId}
        businessId={businessId}
        blocked={blocked}
        holds={holds}
        operation={operation}
      />
      {!readValid && !operation.uncertain && (
        <Button
          type="button"
          variant="outline"
          disabled={operation.busy}
          onClick={() => void operation.reconcile()}
        >
          Refresh current order state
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
      aria-label="Seller-managed delivery"
    >
      <h4 className="font-semibold">Seller-managed delivery</h4>
      <p className="text-sm">
        This uses the existing seller self-dispatch contract. It requires a
        released order with seller-confirmed goods credit (or a legacy advance
        record) and enabled seller settings, and cancels only an unclaimed Fleet
        request. No official vehicle/Driver verification, live GPS, automatic
        bank settlement or Driver pickup OTP is implied.
      </p>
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
              settings.data?.owner
                ? 'Only an active seller business owner can change this setting. Changing it does not dispatch any cargo.'
                : 'Ask an active seller business owner to enable self-dispatch if needed; business membership alone does not grant owner settings access.'
            }
          />
          {settings.data && !settings.data.enabled && (
            <p>
              Self-dispatch is disabled for this business. An active owner must
              explicitly enable it.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={settings.isFetching || blocked}
            onClick={() => void settings.refetch()}
          >
            Refresh self-dispatch setting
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
                ? 'Disable new seller-managed delivery'
                : 'Enable seller-managed delivery for this business'}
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
                Order status: {order.status.replaceAll('_', ' ')}. The server
                checks payment and current Fleet claims again before dispatch.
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
                  {label}
                  <Input
                    aria-label={label}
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
                I confirm the actual vehicle and Driver, and understand an
                unclaimed Fleet request will be cancelled.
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
                Start seller-managed delivery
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
                ready="Seller: enter the actual vehicle registration, Driver name and callable phone, then confirm the declaration. The server must confirm required goods credit/order release and absence of a claimed Fleet trip; request a current order refresh after any rejection. Submit to see field errors."
              />
            </form>
          )}
        </>
      )}
      {dispatch && (
        <>
          <p className="text-sm">
            Seller dispatch:{' '}
            {String(dispatch.status ?? 'UNKNOWN').replaceAll('_', ' ')} ·{' '}
            {dispatch.vehicleRegistration ??
              dispatch.vehicle_registration ??
              'vehicle not supplied'}{' '}
            ·{' '}
            {dispatch.driverName ??
              dispatch.driver_name ??
              'Driver not supplied'}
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
              <p className="text-sm">
                Record actual proof; submission alone does not confirm buyer
                receipt.
              </p>
              <label className="block text-sm">
                Delivery proof reference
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
                Receiver name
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
                I confirm this is the actual delivery evidence; the buyer must
                separately confirm receipt.
              </label>
              {proofForm.formState.errors.confirmed && (
                <p role="alert">
                  {proofForm.formState.errors.confirmed.message}
                </p>
              )}
              <ActionHelp
                id={`${helpId}-proof`}
                reasons={holds}
                ready="Seller: enter the actual proof reference and receiver name, then confirm the declaration. The Buyer must separately confirm receipt; submitting proof does not complete delivery."
              />
              <Button
                aria-describedby={`${helpId}-proof`}
                disabled={blocked || proofForm.formState.isSubmitting}
              >
                Submit seller delivery proof
              </Button>
            </form>
          )}
          {String(dispatch.status).toUpperCase() ===
            'DELIVERY_PENDING_CONFIRMATION' && (
            <p>
              Proof submitted. Awaiting the buyer’s independent receipt
              confirmation.
            </p>
          )}
        </>
      )}
      {!eligible && !dispatch && (
        <p className="text-sm">
          {cargo.tripId
            ? 'A Fleet trip is already assigned. Continue its carrier workflow; seller-managed delivery cannot replace it here.'
            : !cargo.isCargoReady
              ? 'Seller: save packing and confirm packing or actual measured cargo readiness before seller-managed delivery becomes available.'
              : `Seller-managed delivery requires ready cargo without an existing Fleet claim. Current cargo status: ${status.replaceAll('_', ' ')}. Refresh the order and continue its permitted workflow.`}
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
  const operation = useFulfilmentWrite(onSaved, readValid),
    helpId = useId();
  const [pin, setPin] = useState<{ code: string; expiresAt: number } | null>(
      null,
    ),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!pin) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= pin.expiresAt) setPin(null);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pin]);
  useEffect(() => {
    onReceiptBlockedChange?.(operation.busy || operation.uncertain);
    return () => onReceiptBlockedChange?.(false);
  }, [operation.busy, operation.uncertain, onReceiptBlockedChange]);
  const status = String(cargo.backendStatus ?? cargo.status).toUpperCase();
  if (status === 'DELIVERED')
    return (
      <section aria-label="Delivery receipt">
        <h3>Goods received · Delivery complete</h3>
        <p>This delivery was completed by successful Buyer PIN verification.</p>
      </section>
    );
  if (status !== 'DELIVERY_PENDING_CONFIRMATION') return null;
  const resolved = receiptTrip(order, cargo),
    tripId = resolved.state === 'RESOLVED' ? resolved.tripId : null;
  if (!tripId) return <p role="status">{receiptAssignmentHelp}</p>;
  const blocked = operation.busy || operation.uncertain || !readValid;
  return (
    <section
      aria-label="Buyer delivery PIN"
      className="mt-4 space-y-3 rounded border p-4 break-words"
    >
      <h3 className="font-semibold">Receive this delivery with your PIN</h3>
      <p>
        Buyer: {order.buyerBusinessName} · Delivery {cargo.consignmentId} · Trip{' '}
        {cargo.tripRef || tripId}
      </p>
      <p>
        Destination:{' '}
        {addressLabel(
          cargo.destinationDetails ?? { city: cargo.destinationLocation },
        )}
      </p>
      <p>
        Inspect this delivery’s goods, quantities and saved proof before sharing
        the PIN with the assigned Driver. Successful Driver verification
        confirms goods received and completes this exact delivery. Generating or
        displaying the PIN alone does not confirm receipt. No additional email
        code, checkbox or confirmation button is required. Receipt does not
        confirm payment.
      </p>
      <ActionHelp
        id={helpId}
        reasons={holdReasons(operation, readValid)}
        ready="Buyer: share this exact delivery’s PIN only after receiving and inspecting its goods."
      />
      {cargo.deliveryReceiptVerifiedAt ? (
        <p role="status">
          This earlier PIN was verified at {cargo.deliveryReceiptVerifiedAt},
          but receipt finalization is pending reviewed reconciliation. Do not
          request another PIN or email confirmation. Refresh status or report
          the issue.
        </p>
      ) : (
        <>
          {cargo.deliveryReceiptReady !== true && (
            <p role="status">
              Waiting for complete Driver proof, quantities and resolved
              measurement reviews. The receipt PIN is unavailable until those
              checks pass.
            </p>
          )}
          <Button
            type="button"
            className="h-auto max-w-full whitespace-normal"
            variant="outline"
            aria-describedby={helpId}
            disabled={blocked || cargo.deliveryReceiptReady !== true}
            onClick={() =>
              void operation.run(async (post) => {
                const r = await post<{
                  code: string;
                  expiresInSeconds: number;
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
                });
              })
            }
          >
            Issue this consignment’s Driver handoff code
          </Button>
          {readValid && pin && now < pin.expiresAt && (
            <p role="status">
              Delivery PIN: <strong className="font-mono">{pin.code}</strong> ·
              expires in {Math.ceil((pin.expiresAt - now) / 1000)} seconds.
              Sharing it confirms receipt when the assigned Driver verifies it.
            </p>
          )}
        </>
      )}
      <Button
        type="button"
        className="h-auto max-w-full whitespace-normal"
        variant="outline"
        disabled={operation.busy}
        onClick={() => void operation.reconcile()}
      >
        Check this delivery’s receipt status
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
      aria-label="Buyer receipt confirmation"
      className="mt-4 space-y-3 rounded border p-4"
    >
      <h3 className="font-semibold">
        Confirm this consignment’s actual receipt
      </h3>
      <ActionHelp
        id={helpId}
        reasons={holdReasons(operation, readValid)}
        ready="Seller-managed delivery: inspect actual saved proof and confirm receipt using the existing Buyer email action."
      />
      <p>
        Seller-submitted proof:{' '}
        {dispatch.proofReference ??
          dispatch.proof_reference ??
          'Reference missing'}{' '}
        · receiver{' '}
        {dispatch.receiverName ?? dispatch.receiver_name ?? 'not supplied'}.
        This is seller-declared evidence, not independent or government
        verification. Confirm only after actual receipt.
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
        Request buyer email confirmation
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
          <p>
            A five-minute action code was requested for this seller-managed
            consignment. Requesting another is rate limited by the server.
          </p>
          <label className="block text-sm">
            Buyer email action code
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
            I actually received this consignment and reviewed the saved delivery
            proof.
          </label>
          {form.formState.errors.received && (
            <p role="alert">{form.formState.errors.received.message}</p>
          )}
          <Button
            aria-describedby={helpId}
            disabled={blocked || form.formState.isSubmitting}
          >
            {challenge.verified
              ? 'Retry confirmed receipt'
              : 'Verify email and confirm actual receipt'}
          </Button>
        </form>
      )}
      <Feedback operation={operation} />
    </section>
  );
}
