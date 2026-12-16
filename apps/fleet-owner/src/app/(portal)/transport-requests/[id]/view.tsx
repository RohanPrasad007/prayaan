'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@vt/ui/components/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/i18n/field';
import { FreightPriceSummary } from '@/features/freight/FreightPriceSummary';
import { RequestVehicleFit } from '@/features/vehicle-fit/VehicleFitPanel';
import { RequestRoadPanel } from '@/features/locations/RequestRoadPanel';
import { FreightBankInstructions } from '@/features/bank/FreightBankPayments';
import { RequestFacts } from '@/features/requests/RequestFacts';
import { actionable, stage } from '@/features/requests/queue';
import { useRequestMessages } from '@/i18n/requests';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';
import { formatInr } from '@vt/ui/lib/format';
import { Link, useParams } from '@/lib/navigation';
import { transportRequestService } from '@/services/transportRequest.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { apiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { ApiError } from '@/api/client/apiError';
import { useAuth } from '@/context/AuthContext';
import type { TransportRequest } from '@/models';
import { Button } from '@/components/common/Button';

export function TransportRequestDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  const { t } = useRequestMessages();
  return id && userId && businessId ? (
    <RequestDetail
      key={`${userId}:${businessId}:${id}`}
      {...{ id, userId, businessId }}
    />
  ) : (
    <p role="alert">{t('detailScope')}</p>
  );
}

function RequestDetail({
  id,
  userId,
  businessId,
}: {
  id: string;
  userId: string;
  businessId: string;
}) {
  const { t, locale } = useRequestMessages(),
    vt = useWorkflowMessages(),
    errorText = useWorkflowError(),
    client = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  const live = useRef(false),
    lock = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const inScope = () =>
    live.current && apiOwnerRepository.getActiveBusinessId() === businessId;
  const key = ['fleet', 'transport-request', userId, businessId, id];
  const query = useQuery({
    queryKey: key,
    queryFn: () => transportRequestService.getRequestById(id),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const request = query.data;
  const owned = request?.ownerBusinessId === businessId;
  const recovery = useQuery({
    queryKey: [
      'fleet',
      'request-dispatch-state',
      userId,
      businessId,
      request?.id,
    ],
    queryFn: () => apiAssignmentRepository.resolveDispatch(request!.id),
    enabled: Boolean(request && owned),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
  });
  const [dialog, setDialog] = useState<'accept' | 'decline' | null>(null);
  const [message, setMessage] = useState(''),
    [failure, setFailure] = useState(''),
    [reconcile, setReconcile] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ reason: string }>({
    resolver: zodResolver(
      z.object({
        reason: z
          .string()
          .trim()
          .min(3, t('reasonError'))
          .max(500, t('reasonError')),
      }),
    ),
    defaultValues: { reason: '' },
  });
  const mutation = useMutation({
    mutationFn: ({
      action,
      reason,
      requestId,
    }: {
      action: 'accept' | 'decline';
      reason?: string;
      requestId: string;
    }) =>
      action === 'accept'
        ? transportRequestService.safeAcceptRequest(requestId)
        : transportRequestService.safeRejectRequest(requestId, reason),
    retry: false,
  });
  const fresh = query.isSuccess && !query.isFetching && !query.isError;
  const dispatchFresh =
    owned && recovery.isSuccess && !recovery.isError && !recovery.isFetching;
  const dispatch = recovery.data;
  const canDecide = Boolean(
    request &&
    fresh &&
    actionable(request, businessId) &&
    (!owned || (dispatchFresh && dispatch?.mode === 'NEW')),
  );
  const canAccept = canDecide && request?.freightStatus === 'ACCEPTED',
    canDecline = canDecide && owned;
  const refresh = async () => {
    if (lock.current) return;
    const [readback, recovered] = await Promise.all([
      query.refetch(),
      owned ? recovery.refetch() : Promise.resolve(null),
    ]);
    if (inScope() && readback.isSuccess && (!owned || recovered?.isSuccess)) {
      setReconcile(false);
      setFailure('');
    }
  };
  const submit = async (reason?: string) => {
    if (
      !request ||
      !dialog ||
      lock.current ||
      !inScope() ||
      reconcile ||
      !(dialog === 'accept' ? canAccept : canDecline)
    )
      return;
    lock.current = true;
    try {
      const result = await mutation.mutateAsync({
        action: dialog,
        reason,
        requestId: request.id,
      });
      if (!inScope()) return;
      const saved = result.data;
      if (
        !result.success ||
        !saved ||
        saved.id !== request.id ||
        saved.ownerBusinessId !== businessId ||
        saved.status !== (dialog === 'accept' ? 'ACCEPTED' : 'REJECTED')
      ) {
        setFailure(
          result.success
            ? t('reconcile')
            : errorText(result.message || t('reconcile')),
        );
        setReconcile(true);
        return;
      }
      // Decision responses are partial: retain independently fetched cargo, gates and price.
      client.setQueryData<TransportRequest>(key, (old) =>
        old
          ? {
              ...old,
              status: saved.status,
              sourceStatus: saved.status,
              ownerBusinessId: saved.ownerBusinessId,
              ownershipKnown: true,
              rejectionReason: saved.rejectionReason ?? old.rejectionReason,
              decidedAt: saved.decidedAt ?? old.decidedAt,
              planningState: saved.planningState ?? old.planningState,
            }
          : old,
      );
      setMessage(t(dialog === 'accept' ? 'accepted' : 'declined'));
      setDialog(null);
      reset();
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({
        queryKey: ['fleet', 'request-dispatch-state', userId, businessId],
      });
      void client.invalidateQueries({
        queryKey: ['fleet', 'transport-requests', userId, businessId],
      });
    } catch (error) {
      if (inScope()) {
        setFailure(
          errorText(error instanceof Error ? error.message : t('reconcile')),
        );
        setReconcile(true);
      }
    } finally {
      lock.current = false;
    }
  };
  const reject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSubmit((values) => submit(values.reason))(event);
  };
  const denied = [query.error, recovery.error].some(
    (error) => error instanceof ApiError && [401, 403].includes(error.status),
  );
  const foreign =
    request &&
    (request.ownershipKnown === false ||
      (request.ownerBusinessId && !owned) ||
      (request.id !== id && request.publicRef !== id));
  if (denied || foreign)
    return (
      <div role="alert">
        <p>{t('detailUnavailable')}</p>
        <Link
          to="/transport-requests"
          className="inline-flex min-h-11 items-center underline"
        >
          {t('title')}
        </Link>
      </div>
    );
  if (!request)
    return (
      <div
        data-testid={
          query.isFetching ? 'request-detail-loading' : 'request-not-found'
        }
        className="space-y-3"
      >
        <p role={query.isFetching ? 'status' : 'alert'}>
          {query.isFetching
            ? t('detailLoading')
            : query.isError
              ? t('sourceFailure')
              : t('detailUnavailable')}
        </p>
        <Button
          variant="secondary"
          disabled={query.isFetching}
          onClick={() => void refresh()}
        >
          {t('detailRefresh')}
        </Button>
        <Link
          to="/transport-requests"
          className="inline-flex min-h-11 items-center underline"
        >
          {t('title')}
        </Link>
      </div>
    );
  const state = stage(request);
  const planAllowed =
    fresh &&
    dispatchFresh &&
    !reconcile &&
    !mutation.isPending &&
    request.freightStatus === 'ACCEPTED' &&
    ['NEW', 'REVIEWING', 'ACCEPTED'].includes(state) &&
    ['NEW', 'RESUME'].includes(dispatch?.mode ?? '') &&
    (state === 'ACCEPTED' || dispatch?.mode === 'RESUME');
  const reference = request.displayRef || request.publicRef || request.id;
  const ready =
    typeof request.cargoReady === 'boolean'
      ? request.cargoReady
      : request.consignmentStatus === 'READY';
  const shortDate = (value?: string) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(value))
      : t('unknown');
  const open = (action: 'accept' | 'decline', target: HTMLButtonElement) => {
    if (
      lock.current ||
      reconcile ||
      !(action === 'accept' ? canAccept : canDecline)
    )
      return;
    trigger.current = target;
    reset();
    setFailure('');
    setDialog(action);
  };
  return (
    <div data-testid="transport-request-detail-page" className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link
            to="/transport-requests"
            className="inline-flex min-h-11 items-center text-sm text-ink-muted underline"
          >
            ← {t('title')}
          </Link>
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-3xl font-bold break-words text-ink"
          >
            {reference}
          </h1>
          <p className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-full border border-line bg-white px-3 py-1">
              {t(state)}
            </span>
            <span className="py-1 text-ink-muted">
              {t(owned ? 'own' : 'pool')}
            </span>
          </p>
          <p className="text-sm text-ink-muted">
            {t('received')} · {shortDate(request.receivedAt)} · {t('indiaTime')}
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={
            query.isFetching || recovery.isFetching || mutation.isPending
          }
          onClick={() => void refresh()}
        >
          {t('detailRefresh')}
        </Button>
      </header>
      {query.isError && (
        <p
          role="alert"
          className="rounded-card border border-line bg-white p-4"
        >
          {t('stale')} {errorText(query.error)}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="rounded-card border border-line bg-white p-4"
        >
          {message}
        </p>
      )}
      {failure && !dialog && <p role="alert">{failure}</p>}
      <section
        aria-labelledby="planning-title"
        className="space-y-4 rounded-card border border-line bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="max-w-2xl space-y-2">
            <h2 id="planning-title" className="text-xl font-bold">
              {t('planning')}
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              {t('boundary')}
            </p>
            <p className="text-sm">{t('earlyPlanning')}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            {canAccept && (
              <Button
                data-testid="accept-request-btn"
                disabled={reconcile || mutation.isPending}
                onClick={(event) => open('accept', event.currentTarget)}
              >
                {t('accept')}
              </Button>
            )}
            {planAllowed && (
              <Link
                data-testid="assign-vehicle-btn"
                to={`/transport-requests/${encodeURIComponent(request.id)}/select-vehicle`}
                className="inline-flex min-h-11 items-center justify-center rounded-btn bg-rust px-5 text-sm font-bold text-white no-underline hover:bg-primary-hover"
              >
                {t(dispatch?.mode === 'RESUME' ? 'resume' : 'startPlan')}
              </Link>
            )}
            {fresh &&
              dispatchFresh &&
              !mutation.isPending &&
              dispatch?.mode === 'ASSIGNED' &&
              dispatch.assignmentId && (
                <Link
                  to={`/assignments/${encodeURIComponent(dispatch.assignmentId)}`}
                  className="inline-flex min-h-11 items-center rounded-btn bg-rust px-5 text-sm font-bold text-white"
                >
                  {t('assignment')}
                </Link>
              )}
            {canDecline && (
              <Button
                variant="secondary"
                data-testid="reject-request-btn"
                disabled={reconcile || mutation.isPending}
                onClick={(event) => open('decline', event.currentTarget)}
              >
                {t('decline')}
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <div>
            <h3 className="mb-1 font-semibold">{t('fleetNext')}</h3>
            <p>
              {!['NEW', 'REVIEWING', 'ACCEPTED'].includes(state)
                ? t('detailClosed')
                : request.freightStatus !== 'ACCEPTED'
                  ? t('freightBlock')
                  : !owned
                    ? t('claimFirst')
                    : recovery.isError
                      ? t('recoveryFailure')
                      : recovery.isFetching
                        ? t('checkingPlan')
                        : dispatch?.mode === 'NEW'
                          ? t(state === 'ACCEPTED' ? 'newPlan' : 'acceptFirst')
                          : dispatch?.mode === 'RESUME'
                            ? t('resumeHelp')
                            : dispatch?.mode === 'ASSIGNED'
                              ? t('assignedHelp')
                              : dispatch?.mode === 'CLOSED'
                                ? t('detailClosed')
                                : t('blockedPlan')}
            </p>
            {dispatchFresh && dispatch?.reason && (
              <p className="mt-2 text-ink-muted">
                {errorText(dispatch.reason)}
              </p>
            )}
            {dispatch?.trip && (
              <p className="mt-2 break-words text-ink-muted">
                {t('recordedPlan')} ·{' '}
                {dispatch.trip.publicRef || dispatch.trip.id} · {t('revision')}{' '}
                {dispatch.trip.version}
                <br />
                {shortDate(dispatch.trip.plannedStartAt)} →{' '}
                {shortDate(dispatch.trip.plannedEndAt)} · {t('indiaTime')}
              </p>
            )}
          </div>
          <div>
            <h3 className="mb-1 font-semibold">{t('readinessTitle')}</h3>
            <p>
              {t(
                ready
                  ? 'ready'
                  : request.cargoReady === false ||
                      request.consignmentStatus === 'PENDING'
                    ? 'preparing'
                    : 'readinessUnknown',
              )}
            </p>
            <p className="mt-2 text-ink-muted">{t('pickupBoundary')}</p>
          </div>
        </div>
      </section>
      {state === 'REJECTED' && request.rejectionReason && (
        <section
          data-testid="rejection-reason-banner"
          className="rounded-card border border-line bg-white p-5"
        >
          <h2 className="font-semibold">{t('recordedDecline')}</h2>
          <p className="mt-2 break-words whitespace-pre-wrap">
            {request.rejectionReason}
          </p>
        </section>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <section
          aria-labelledby="cargo-title"
          className="min-w-0 space-y-5 rounded-card border border-line bg-white p-5 sm:p-6 lg:col-span-2"
        >
          <h2 id="cargo-title" className="text-xl font-bold">
            {t('cargoGates')}
          </h2>
          <div className="grid gap-4 border-b border-line pb-5 sm:grid-cols-2">
            <div>
              <h3 className="text-sm text-ink-muted">{t('pickupGate')}</h3>
              <p className="mt-1 text-lg font-semibold break-words">
                {request.origin?.locationName || t('unknown')}
              </p>
            </div>
            <div>
              <h3 className="text-sm text-ink-muted">{t('deliveryGate')}</h3>
              <p className="mt-1 text-lg font-semibold break-words">
                {request.destination?.locationName || t('unknown')}
              </p>
            </div>
          </div>
          <RequestFacts request={request} />
          <div className="border-t border-line pt-4 text-sm">
            <h3 className="mb-1 text-ink-muted">{vt('m84cb6c3d4fd1')}</h3>
            <p className="break-words whitespace-pre-wrap">
              {request.cargo?.handlingNotes || t('unknown')}
            </p>
          </div>
          {[
            'SELLER_PROFILE_CONFIRMED',
            'SELLER_SHIPMENT_PACKING_CONFIRMED',
          ].includes(request.cargo?.measurementSource ?? '') && (
            <p className="text-sm text-ink-muted">{vt('m906c76f38f82')}</p>
          )}
          <dl className="grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted">{t('body')}</dt>
              <dd>{request.requiredBodyType || t('unknown')}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">{t('packing')}</dt>
              <dd>{request.cargo?.packageType || t('unknown')}</dd>
            </div>
          </dl>
        </section>
        <div data-testid="freight-estimate-card" className="min-w-0 space-y-3">
          <FreightPriceSummary request={request} />
          {Boolean(request.freightEstimate?.lineItems?.length) && (
            <details className="rounded-card border border-line bg-white">
              <summary className="min-h-11 cursor-pointer p-4 font-semibold">
                {vt('m6a93d3f9e3a4')}
              </summary>
              <dl className="space-y-3 p-4 pt-0">
                {request.freightEstimate!.lineItems!.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap justify-between gap-2 text-sm"
                  >
                    <dt>{item.label}</dt>
                    <dd>
                      {item.formattedAmount ||
                        formatInr(item.amountMinor / 100, locale)}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </div>
      </div>
      <section aria-labelledby="context-title" className="space-y-3">
        <h2 id="context-title" className="text-lg font-bold">
          {t('supporting')}
        </h2>
        <details className="rounded-card border border-line bg-white">
          <summary className="min-h-11 cursor-pointer p-4 font-semibold">
            {t('roadContext')}
          </summary>
          <div className="p-4 pt-0">
            <RequestRoadPanel
              userId={userId}
              businessId={businessId}
              consignmentId={request.consignmentId}
              origin={request.origin}
              destination={request.destination}
            />
          </div>
        </details>
        <details className="rounded-card border border-line bg-white">
          <summary className="min-h-11 cursor-pointer p-4 font-semibold">
            {t('fitContext')}
          </summary>
          <div className="p-4 pt-0">
            <RequestVehicleFit
              requestId={request.id}
              userId={userId}
              businessId={businessId}
            />
          </div>
        </details>
        <details className="rounded-card border border-line bg-white">
          <summary className="min-h-11 cursor-pointer p-4 font-semibold">
            {t('bankContext')}
          </summary>
          <div className="p-4 pt-0">
            <FreightBankInstructions consignmentId={request.consignmentId} />
          </div>
        </details>
        {['NEW', 'REVIEWING', 'ACCEPTED'].includes(state) && (
          <Link
            to={`/transport-requests?poolRequestId=${encodeURIComponent(request.id)}#on-route-pooling`}
            className="inline-flex min-h-11 items-center text-sm underline"
          >
            {t('pooling')}
          </Link>
        )}
      </section>
      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open && !lock.current) setDialog(null);
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto"
          showCloseButton={!mutation.isPending}
          onEscapeKeyDown={(event) => {
            if (lock.current) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (lock.current) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (trigger.current?.isConnected
              ? trigger.current
              : heading.current
            )?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {t(dialog === 'decline' ? 'decline' : 'accept')} · {reference}
            </DialogTitle>
            <DialogDescription>
              {t(dialog === 'decline' ? 'declineHelp' : 'boundary')}
            </DialogDescription>
          </DialogHeader>
          <RequestFacts request={request} />
          {(!fresh || !(dialog === 'accept' ? canAccept : canDecline)) && (
            <p role="alert">{t('noLonger')}</p>
          )}
          {failure && <p role="alert">{failure}</p>}
          {reconcile && <p role="alert">{t('reconcile')}</p>}
          {dialog === 'decline' ? (
            <form onSubmit={reject}>
              <FieldGroup>
                <Field data-invalid={Boolean(errors.reason)}>
                  <FieldLabel htmlFor="reject-reason">{t('reason')}</FieldLabel>
                  <textarea
                    id="reject-reason"
                    data-testid="reject-reason-input"
                    {...register('reason')}
                    rows={4}
                    disabled={mutation.isPending}
                    aria-invalid={Boolean(errors.reason)}
                    aria-describedby={
                      errors.reason ? 'reason-error' : undefined
                    }
                    className="w-full rounded border border-line p-3"
                  />
                  {errors.reason && (
                    <FieldError
                      id="reason-error"
                      data-testid="reject-reason-error"
                    >
                      {errors.reason.message}
                    </FieldError>
                  )}
                </Field>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={mutation.isPending}
                    onClick={() => setDialog(null)}
                  >
                    {t('cancel')}
                  </Button>
                  <Button
                    type="submit"
                    data-testid="confirm-reject-btn"
                    isLoading={mutation.isPending}
                    disabled={!canDecline || reconcile}
                  >
                    {t('declineConfirm')}
                  </Button>
                </div>
              </FieldGroup>
            </form>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                disabled={mutation.isPending}
                onClick={() => setDialog(null)}
              >
                {t('cancel')}
              </Button>
              <Button
                data-testid="confirm-accept-btn"
                isLoading={mutation.isPending}
                disabled={!canAccept || reconcile}
                onClick={() => void submit()}
              >
                {t('confirm')}
              </Button>
            </div>
          )}
          {reconcile && (
            <Button
              variant="secondary"
              disabled={
                query.isFetching || recovery.isFetching || mutation.isPending
              }
              onClick={() => void refresh()}
            >
              {t('detailRefresh')}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export default TransportRequestDetailPage;
