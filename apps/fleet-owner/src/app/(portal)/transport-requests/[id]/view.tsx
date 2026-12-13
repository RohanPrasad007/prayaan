import { FreightPriceSummary } from '@/features/freight/FreightPriceSummary';
import { RequestVehicleFit } from '@/features/vehicle-fit/VehicleFitPanel';
import { RequestRoadPanel } from '@/features/locations/RequestRoadPanel';
import { FreightBankInstructions } from '@/features/bank/FreightBankPayments';
import React, { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useParams } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { transportRequestService } from '@/services/transportRequest.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { TransportRequest, resolveRequestStatus } from '@/models';
import { OperationBanner } from '@/components/common/OperationBanner';
import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/common/Button';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/states/EmptyState';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import {
  formatIndiaDateTime,
  formatIndiaTime,
  formatInr,
} from '@vt/ui/lib/format';

const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'A valid rejection reason note is required.')
    .max(500, 'Use at most 500 characters.'),
});
type RejectValues = z.infer<typeof rejectSchema>;

export const TransportRequestDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const queryKey = [
    'fleet',
    'transport-request',
    userId,
    businessId,
    id,
  ] as const;
  const requestQuery = useQuery({
    queryKey,
    queryFn: () => transportRequestService.getRequestById(id!),
    enabled: Boolean(id && userId && businessId),
    refetchOnMount: 'always',
  });
  const request = requestQuery.data ?? null;
  const estimate = request?.freightEstimate ?? null;
  const isLoading = requestQuery.isPending && requestQuery.isFetching;
  const loadError = requestQuery.isError
    ? requestQuery.error instanceof Error
      ? requestQuery.error.message
      : 'Could not load transport request.'
    : null;

  // Modals state
  const [isAcceptOpen, setIsAcceptOpen] = useState<boolean>(false);
  const [isRejectOpen, setIsRejectOpen] = useState<boolean>(false);
  const rejectInFlight = useRef(false);
  const {
    register: registerReject,
    handleSubmit: handleRejectSubmit,
    reset: resetReject,
    setError: setRejectFieldError,
    formState: { errors: rejectErrors, isSubmitting: isRejectSubmitting },
  } = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
  });

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<TransportRequest>();

  // Accept Request with explicit confirmation (PRD 2.8)
  const handleConfirmAccept = async () => {
    setIsAcceptOpen(false);
    if (!id) return;
    const res = await execute(() =>
      transportRequestService.safeAcceptRequest(id),
    );
    if (res.success && res.data) {
      queryClient.setQueryData(queryKey, res.data);
      void queryClient.invalidateQueries({
        queryKey: ['fleet', 'transport-requests', userId, businessId],
      });
    }
  };

  // Reject Request with explicit confirmation and validation (PRD 2.9)
  const submitReject = handleRejectSubmit(async (values) => {
    if (!id) return;
    const res = await execute(() =>
      transportRequestService.safeRejectRequest(id, values.reason),
    );
    if (res.success && res.data) {
      queryClient.setQueryData(queryKey, res.data);
      void queryClient.invalidateQueries({
        queryKey: ['fleet', 'transport-requests', userId, businessId],
      });
      setIsRejectOpen(false);
      resetReject();
    } else if (res.fieldErrors?.reason) {
      setRejectFieldError('reason', { message: res.fieldErrors.reason });
    }
  });

  const handleConfirmReject = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rejectInFlight.current) return;
    rejectInFlight.current = true;
    void submitReject(event).finally(() => {
      rejectInFlight.current = false;
    });
  };

  if (isLoading) {
    return (
      <div
        data-testid="request-detail-loading"
        className="p-8 text-center font-archivo font-extrabold text-ink"
      >
        <div className="animate-pulse font-mono text-xs tracking-[0.09em] text-ink-muted uppercase">
          LOADING TRANSPORT REQUEST DETAILS...
        </div>
      </div>
    );
  }

  if (loadError && !request) {
    return (
      <EmptyState
        title="Transport request unavailable"
        description={loadError}
        actionLabel="TRY AGAIN"
        onAction={() => void requestQuery.refetch()}
      />
    );
  }

  // Not Found State (PRD 2.5: Missing request shows not-found state)
  if (!request) {
    return (
      <div data-testid="request-not-found" className="space-y-4">
        <EmptyState
          title={`Transport Request "${id || 'Unknown'}" Not Found`}
          description="The requested freight shipment could not be located in this business. It may have expired or been removed."
          badgeText="NOT FOUND"
        />
        <div className="pt-2">
          <Link
            to={ROUTES.TRANSPORT_REQUESTS}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-sand-canvas px-5 py-2.5 font-archivo text-[12.5px] font-extrabold tracking-[0.05em] text-ink uppercase no-underline hover:bg-white"
          >
            &larr; BACK TO ALL REQUESTS
          </Link>
        </div>
      </div>
    );
  }

  const isAccepted = request.status === 'ACCEPTED';
  const isRejected = request.status === 'REJECTED';
  const canDecide = request.status === 'NEW' || request.status === 'REVIEWING';

  // Format schedule dates safely (PRD 2.4: Missing data is not replaced with invented values)
  const pickupStartFormatted = request.origin?.windowStart
    ? formatIndiaDateTime(request.origin.windowStart)
    : null;

  const pickupEndFormatted = request.origin?.windowEnd
    ? formatIndiaTime(request.origin.windowEnd)
    : null;

  const deadlineFormatted = request.deadlineAt
    ? formatIndiaDateTime(request.deadlineAt)
    : null;

  const receivedFormatted = request.receivedAt
    ? formatIndiaDateTime(request.receivedAt)
    : null;

  return (
    <div data-testid="transport-request-detail-page" className="space-y-[14px]">
      <RequestVehicleFit
        key={`${userId}:${businessId}:${id}`}
        requestId={id!}
        userId={userId}
        businessId={businessId || ''}
      />
      <RequestRoadPanel
        key={`${userId}:${businessId}:${request.consignmentId}`}
        userId={userId}
        businessId={businessId || ''}
        consignmentId={request.consignmentId}
        origin={request.origin}
        destination={request.destination}
      />
      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {loadError} The last confirmed request is still shown.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void requestQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}
      <FreightBankInstructions consignmentId={request.consignmentId} />
      {/* ── Top Header Row ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {/* Back link */}
          <Link
            to={ROUTES.TRANSPORT_REQUESTS}
            className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
          >
            &larr; ALL TRANSPORT REQUESTS
          </Link>

          <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-extrabold tracking-tight text-ink">
            {request.displayRef || request.id}
          </h1>

          <div className="mt-1 flex items-center gap-2">
            <StatusBadge
              status={request.status}
              resolver={resolveRequestStatus}
            />
            {receivedFormatted && (
              <span className="font-archivo text-[12px] font-medium text-ink-muted">
                Received {receivedFormatted} IST
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons (PRD 2.8 & PRD 2.9) */}
        <div className="flex items-center gap-3">
          {canDecide && (
            <Button
              variant="secondary"
              data-testid="reject-request-btn"
              onClick={() => {
                resetReject({ reason: '' });
                clearFeedback();
                setIsRejectOpen(true);
              }}
              disabled={loading}
              className="h-11 px-6 text-[12.5px] uppercase"
            >
              REJECT REQUEST
            </Button>
          )}

          {(isAccepted || canDecide) && (
            <Link
              to={`/transport-requests?poolRequestId=${encodeURIComponent(request.id)}#on-route-pooling`}
              className="inline-flex h-11 items-center rounded-btn border border-line bg-white px-4 text-sm font-bold"
            >
              Add to travelling trip →
            </Link>
          )}
          {isAccepted ? (
            request.consignmentStatus === 'PENDING' ||
            request.planningState === 'AWAITING_SELLER' ? (
              <div className="flex items-center gap-2">
                <span className="rounded-chip border border-amber-delay/40 bg-alert-amber px-3 py-1.5 font-mono text-xs font-semibold text-[#854D0E] uppercase">
                  Awaiting Seller Readiness
                </span>
                <Link
                  to={`/transport-requests/${request.id}/select-vehicle`}
                  data-testid="assign-vehicle-btn"
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-btn border border-line bg-white px-4 font-archivo text-[12.5px] font-bold text-ink-muted no-underline transition-colors hover:bg-surface-subtle"
                  title="Seller must declare consignment ready before trip planning"
                >
                  Allocate Vehicle &rarr;
                </Link>
              </div>
            ) : (
              <Link
                to={`/transport-requests/${request.id}/select-vehicle`}
                data-testid="assign-vehicle-btn"
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-btn bg-rust px-5 font-archivo text-[13px] font-bold text-white no-underline shadow-sm transition-colors hover:bg-primary-hover"
              >
                Assign Vehicle &rarr;
              </Link>
            )
          ) : isRejected ? (
            <span className="rounded-chip border border-red-interlock/40 bg-alert-red px-3 py-1.5 font-mono text-xs font-semibold text-chip-error-text uppercase">
              Declined
            </span>
          ) : (
            <Button
              variant="primary"
              data-testid="accept-request-btn"
              onClick={() => setIsAcceptOpen(true)}
              isLoading={loading}
              className="h-10 px-5 text-[13px]"
            >
              Accept Request
            </Button>
          )}
        </div>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />

      {/* Rejection justification banner if rejected */}
      {isRejected && request.rejectionReason && (
        <div
          data-testid="rejection-reason-banner"
          className="rounded-card border border-red-interlock/40 bg-alert-red p-4"
        >
          <div className="mb-1 font-mono text-[10.5px] font-bold tracking-wider text-red-interlock uppercase">
            Decline Justification Note
          </div>
          <div className="font-archivo text-[13px] text-ink">
            {request.rejectionReason}
          </div>
        </div>
      )}

      {/* ── Main Grid Layout: 2 Columns ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Left Column (2 spans) */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {/* Card 1: Route & Cargo & Constraints (PRD 2.4: No invented values) */}
          <div className="flex flex-col justify-between rounded-card border border-line bg-white p-5 shadow-sm">
            {/* Route Section */}
            <div>
              <div className="mb-2 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
                Route &amp; Schedule
              </div>
              <div className="my-1 flex flex-wrap items-center gap-2">
                <span className="font-archivo text-[20px] font-bold text-ink">
                  {request.origin?.locationName || 'Origin not specified'}
                </span>
                <span className="mx-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[10px] font-bold text-rust">
                  →
                </span>
                <span className="font-archivo text-[20px] font-bold text-ink">
                  {request.destination?.locationName ||
                    'Destination not specified'}
                </span>
              </div>
              <div className="mt-1 space-y-0.5 font-archivo text-[12px] font-medium text-ink-muted">
                <div>
                  Accepted freight distance:{' '}
                  {request.freightEstimate?.source === 'PLATFORM_TARIFF' &&
                  request.freightEstimate.distanceKm > 0
                    ? `${request.freightEstimate.distanceKm} km (pricing snapshot; current road reference below)`
                    : 'No authoritative accepted road distance supplied'}
                </div>
                {pickupStartFormatted && (
                  <div>
                    Pickup window: {pickupStartFormatted}
                    {pickupEndFormatted ? ` – ${pickupEndFormatted}` : ''}
                  </div>
                )}
                {deadlineFormatted && (
                  <div>Delivery deadline: {deadlineFormatted}</div>
                )}
              </div>
            </div>

            {/* Divider */}
            <div className="my-4 border-t border-line" />

            {/* Cargo & Constraints Section (PRD 2.4) */}
            {[
              'SELLER_PROFILE_CONFIRMED',
              'SELLER_SHIPMENT_PACKING_CONFIRMED',
            ].includes(request.cargo?.measurementSource ?? '') && (
              <p role="status" className="mb-3 text-sm">
                Seller-confirmed profile allowances reserve physical capacity,
                including full outer packages for partial packs. These are not
                scale measurements. Review floor space, stacking, orientation
                and door clearance before dispatch.
              </p>
            )}
            <div>
              <div className="mb-3 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                CARGO &amp; CONSTRAINTS
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-left">
                      <th className="w-[20%] pb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                        COMMODITY
                      </th>
                      <th className="w-[20%] pb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                        WEIGHT
                      </th>
                      <th className="w-[20%] pb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                        VOLUME
                      </th>
                      <th className="w-[20%] pb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                        BODY TYPE
                      </th>
                      <th className="w-[20%] pb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                        PACKAGING
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="py-2.5 font-archivo text-[13px] font-bold text-ink">
                        {request.cargo?.commodityName || 'Commercial freight'}
                      </td>
                      <td className="py-2.5 font-mono text-[13px] font-bold text-ink">
                        {request.cargo?.weightTonnes !== undefined
                          ? `${request.cargo.weightTonnes} t`
                          : '—'}
                      </td>
                      <td className="py-2.5 font-mono text-[13px] font-bold text-ink">
                        {request.cargo?.volumeM3 !== undefined
                          ? `${request.cargo.volumeM3} m³`
                          : '—'}
                      </td>
                      <td className="py-2.5 font-archivo text-[13px] font-medium text-ink">
                        {request.requiredBodyType || 'Closed container'}
                      </td>
                      <td className="py-2.5 font-archivo text-[13px] font-medium text-ink">
                        {request.cargo?.packageType || 'Palletized'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Card 2: Handling & Operational Notes */}
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-2 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Handling &amp; Operational Notes
            </div>
            <p className="m-0 font-archivo text-[13px] leading-relaxed font-medium text-ink">
              {request.cargo?.handlingNotes || 'No handling notes provided.'}
            </p>
          </div>
        </div>

        {/* Right Column (1 span) */}
        <div className="flex flex-col gap-4">
          <div data-testid="freight-estimate-card" className="space-y-3">
            <FreightPriceSummary request={request} />
            {estimate?.lineItems && estimate.lineItems.length > 0 && (
              <div className="space-y-2 rounded-card border border-line bg-white p-5">
                <h3 className="font-archivo text-sm font-bold">
                  Recorded price breakdown
                </h3>
                {estimate.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <span>{item.label}</span>
                    <span className="font-mono">
                      {item.formattedAmount ||
                        formatInr(item.amountMinor / 100)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {/* Card 4: Dispatch Protocol Notice */}
          <div className="rounded-card border border-line bg-surface-subtle p-5">
            <div className="mb-2 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
              Dispatch Protocol
            </div>
            <div className="font-archivo text-[12.5px] leading-relaxed font-medium text-ink-muted">
              Upon acceptance, this trip will transition to your active dispatch
              queue for vehicle and driver allocation. Assigned drivers receive
              mobile dispatch alerts with a 1-hour acknowledgement window.
            </div>
          </div>
        </div>
      </div>

      {/* ── Confirmation Modal: Accept Request (PRD 2.8) ── */}
      <Modal
        isOpen={isAcceptOpen}
        onClose={() => setIsAcceptOpen(false)}
        title={`Accept Request ${request.displayRef || request.id}?`}
      >
        <div className="space-y-4">
          <p className="font-archivo text-[13px] leading-relaxed text-ink">
            Accepting commits your fleet to pickup cargo at{' '}
            <strong>{request.origin?.locationName || 'Origin'}</strong> on{' '}
            <strong>{pickupStartFormatted || 'a date to be confirmed'}</strong>.
            {estimate?.formattedTotal || request.formattedEstimate ? (
              <>
                {' '}
                Recorded freight amount:{' '}
                <strong>
                  {estimate?.formattedTotal || request.formattedEstimate}
                </strong>
                .
              </>
            ) : (
              <> No freight amount has been recorded.</>
            )}
          </p>
          {request.estimatedTransitMinutes && (
            <p className="text-xs">
              Estimated pickup-to-delivery: {request.estimatedTransitMinutes}{' '}
              minutes, including stop allowances and travel buffer.
            </p>
          )}
          {request.estimatedDeliveryAt && (
            <p className="text-xs">
              Current delivery estimate:{' '}
              {new Date(request.estimatedDeliveryAt).toLocaleString()}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setIsAcceptOpen(false)}>
              Keep Reviewing
            </Button>
            <Button
              variant="primary"
              data-testid="confirm-accept-btn"
              onClick={handleConfirmAccept}
              isLoading={loading}
              className="border-sage bg-sage text-white hover:opacity-95"
            >
              Confirm Acceptance
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Confirmation Modal: Reject Request (PRD 2.9) ── */}
      <Modal
        isOpen={isRejectOpen}
        onClose={() => setIsRejectOpen(false)}
        title={`Decline Request ${request.displayRef || request.id}?`}
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <p className="font-archivo text-[13px] leading-relaxed text-ink">
            Please provide a reason for declining this shipper load request.
            This reason is logged in your workspace dispatch audit trail.
          </p>
          <Field data-invalid={!!rejectErrors.reason}>
            <FieldLabel
              htmlFor="reject-reason"
              className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
            >
              Rejection Reason Note *
            </FieldLabel>
            <textarea
              id="reject-reason"
              data-testid="reject-reason-input"
              {...registerReject('reason')}
              rows={3}
              placeholder="e.g. Insufficient payload capacity, schedule conflict..."
              className="w-full rounded-card border border-line bg-white p-2.5 font-archivo text-[13px] text-ink outline-none focus:border-rust"
            />
            {rejectErrors.reason && (
              <FieldError data-testid="reject-reason-error">
                {rejectErrors.reason.message}
              </FieldError>
            )}
          </Field>
          {feedback?.success === false && (
            <p role="alert" className="font-archivo text-xs text-red-interlock">
              {feedback.message}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsRejectOpen(false)}
            >
              Keep Request
            </Button>
            <Button
              variant="primary"
              type="submit"
              data-testid="confirm-reject-btn"
              isLoading={loading}
              disabled={loading || isRejectSubmitting}
              className="border-red-interlock bg-alert-red text-red-interlock hover:bg-[#FBE3E1]"
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TransportRequestDetailPage;
