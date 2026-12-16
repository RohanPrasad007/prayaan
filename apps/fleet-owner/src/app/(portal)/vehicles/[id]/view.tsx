'use client';
import { httpClient } from '@/api/client/httpClient';
import {
  reviewFeedbackSchema,
  type ReviewFeedback,
} from '@/models/reviewFeedback';
import { VehicleApprovalSummary } from '@/components/common/VehicleApprovalSummary';
import { ApiError } from '@/api/client/apiError';
import { latestDocuments } from '@/models/documentReview';
import { DocumentDecision } from '@/components/common/DocumentDecision';
import { useDocumentReviewRefresh } from '@/hooks/useDocumentReviewRefresh';
import {
  fleetSessionGeneration,
  assertFleetSession,
} from '@/api/client/sessionBoundary';
import { AuthContext } from '@/context/AuthContext';
import { BRAND_CONFIG } from '@/config/brand';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { vehicleService, documentService, assignmentService } from '@/services';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import type { DriverAssignment } from '@/models';
import {
  matchingAssignments,
  effectiveAvailability,
  documentExpired,
} from '@/features/vehicles/model';
import { VehicleCapacity } from '@/features/vehicles/VehicleCapacity';
import { VehicleDocumentPreview } from '@/features/vehicles/VehicleDocumentPreview';
import { useVehicleMessages } from '@/i18n/vehicles';
import {
  Vehicle,
  FleetDocument,
  VehicleAvailabilityStatus,
  DocumentKind,
} from '@/models';
import { StatusBadge, Button } from '@/components';
import {
  resolveVehicleAvailability,
  resolveDocumentStatus,
} from '@/models/statuses';
import { EmptyState } from '@/components/common/states';
import { OperationBanner } from '@/components/common/OperationBanner';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export const REQUIRED_COMPLIANCE_DOCS: {
  kind: DocumentKind;
  label: string;
  description: string;
}[] = [
  {
    kind: 'REGISTRATION_CERTIFICATE',
    label: 'Registration Certificate (RC)',
    description:
      'Registration document record; no registry lookup is performed',
  },
  {
    kind: 'FITNESS_CERTIFICATE',
    label: 'Fitness Certificate',
    description: 'Fitness document record; independent human inspection only',
  },
  {
    kind: 'INSURANCE_POLICY',
    label: 'Insurance Policy',
    description: 'Commercial motor liability policy coverage',
  },
  {
    kind: 'POLLUTION_UNDER_CONTROL',
    label: 'Pollution Certificate (PUC)',
    description: 'Emissions document record; no official validity check',
  },
];

export const VehicleDetailPage: React.FC = () => {
  const auth = React.useContext(AuthContext);
  const actorId = auth?.session?.user?.userId ?? auth?.session?.userId ?? '';
  const { id } = useParams<{ id: string }>();
  const businessId = apiOwnerRepository.getActiveBusinessId();
  return (
    <VehicleDetailContent
      key={`${actorId}:${businessId}:${fleetSessionGeneration()}:${id}`}
    />
  );
};
const VehicleDetailContent: React.FC = () => {
  const { t, locale } = useVehicleMessages();
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const [assignments, setAssignments] = useState<DriverAssignment[] | null>(
    null,
  );
  const workflowLocale = useWorkflowLocale();

  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [finalFeedback, setFinalFeedback] = useState<ReviewFeedback | null>(
    null,
  );
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [documents, setDocuments] = useState<FleetDocument[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [initialCheckedAt, setInitialCheckedAt] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<Vehicle>();

  const hasPendingDocs = latestDocuments(documents).some(
    (d) =>
      d.verificationStatus === 'PENDING_REVIEW' ||
      d.verificationStatus === 'UPLOADED_AWAITING_REVIEW',
  );

  const requiredDocStatus = REQUIRED_COMPLIANCE_DOCS.map((req) => {
    const primary =
      latestDocuments(documents).find((d) => d.kind === req.kind) || null;

    return {
      ...req,
      uploadedDoc: primary,
      isVerified:
        primary?.verificationStatus === 'MANUALLY_REVIEWED' &&
        !documentExpired(primary),
      isPending:
        primary?.verificationStatus === 'PENDING_REVIEW' ||
        primary?.verificationStatus === 'UPLOADED_AWAITING_REVIEW',
      isRejected: ['REJECTED', 'SUSPECTED_FORGERY'].includes(
        primary?.verificationStatus || '',
      ),
      isMissing: !primary,
    };
  });

  const verifiedCount = requiredDocStatus.filter((r) => r.isVerified).length;

  const additionalDocuments = documents.filter(
    (d) => !requiredDocStatus.some((r) => r.uploadedDoc?.id === d.id),
  );

  const requestVersion = useRef(0);
  const pageLive = useRef(true);
  useEffect(() => {
    pageLive.current = true;
    return () => {
      pageLive.current = false;
    };
  }, []);
  const loadData = useCallback(
    async (silent: boolean = false) => {
      if (!id) {
        setNotFound(true);
        if (!silent) setIsLoading(false);
        return;
      }

      const version = ++requestVersion.current;
      const session = fleetSessionGeneration();
      const current = () =>
        pageLive.current &&
        version === requestVersion.current &&
        apiOwnerRepository.getActiveBusinessId() === businessId;
      try {
        if (!silent) setIsLoading(true);
        const found = await vehicleService.getVehicleById(id, true);
        assertFleetSession(session);
        if (!current()) return;
        if (
          businessId !== apiOwnerRepository.getActiveBusinessId() ||
          (found?.ownerBusinessId &&
            businessId &&
            found.ownerBusinessId !== businessId)
        ) {
          setVehicle(null);
          setDocuments([]);
          setAssignments(null);
          throw new Error('FLEET_SCOPE_CHANGED');
        }
        if (found) {
          setVehicle(found);
          setNotFound(false);
          setDocumentError(null);
          try {
            const [mergedDocs, finalDecision, currentAssignments] =
              await Promise.all([
                documentService.getDocumentsForEntity('VEHICLE', found.id),
                httpClient
                  .get<unknown>(
                    `/api/v1/verification-feedback/VEHICLE/${found.id}`,
                  )
                  .then((value) => reviewFeedbackSchema.parse(value))
                  .catch((error: unknown) => {
                    if (
                      error instanceof ApiError &&
                      [401, 403].includes(error.status)
                    )
                      throw error;
                    return null;
                  }),
                Promise.resolve()
                  .then(() => assignmentService.listAssignments())
                  .catch(() => null),
              ]);
            assertFleetSession(session);
            if (!current()) return;
            mergedDocs.sort((a, b) => {
              const timeA = new Date(
                a.uploadedAt || a.createdAt || 0,
              ).getTime();
              const timeB = new Date(
                b.uploadedAt || b.createdAt || 0,
              ).getTime();
              return timeB - timeA;
            });
            setAssignments(currentAssignments);
            setDocuments(mergedDocs);
            setFinalFeedback(finalDecision);
            setInitialCheckedAt(new Date().toISOString());
          } catch (error) {
            if (!current()) return;
            if (error instanceof ApiError && [401, 403].includes(error.status))
              setVehicle(null);
            setDocuments([]);
            setAssignments(null);
            setFinalFeedback(null);
            setDocumentError(
              'Could not load compliance documents. Retry to see the current review status.',
            );
            throw error;
          }
        } else {
          setVehicle(null);
          setDocuments([]);
          setAssignments(null);
          setNotFound(true);
        }
      } catch (error) {
        if (!current()) return;
        if (
          fleetSessionGeneration() !== session ||
          apiOwnerRepository.getActiveBusinessId() !== businessId ||
          (error instanceof ApiError && [401, 403].includes(error.status))
        ) {
          setVehicle(null);
          setDocuments([]);
        }
        setDocumentError(
          'Current vehicle and document state could not be loaded. Retry to check your access.',
        );
        throw error;
      } finally {
        if (current() && !silent) setIsLoading(false);
      }
    },
    [id, businessId],
  );

  useEffect(() => {
    void loadData().catch(() => undefined);
  }, [loadData]);

  const refreshReviews = useCallback(() => loadData(true), [loadData]);
  const reviewRefresh = useDocumentReviewRefresh(
    refreshReviews,
    hasPendingDocs ||
      documents.some((d) => d.reviewState?.entityApproval.ready === false),
  );

  // Direct status update (Test Case F-3.3)
  const handleUpdateStatus = async (status: VehicleAvailabilityStatus) => {
    if (
      !vehicle ||
      loading ||
      documentError ||
      assignments === null ||
      vehicle.specificationEditLocked !== false ||
      matchingAssignments(vehicle, assignments).length
    )
      return;
    const res = await execute(() =>
      vehicleService.safeUpdateAvailability(vehicle.id, status),
    );
    if (res.success && res.data) {
      setVehicle(res.data);
    }
  };

  // Toggle availability (PRD 3.13 & 3.14)
  const handleToggleAvailability = async () => {
    if (
      !vehicle ||
      loading ||
      documentError ||
      assignments === null ||
      vehicle.specificationEditLocked !== false ||
      matchingAssignments(vehicle, assignments).length
    )
      return;
    const nextStatus =
      vehicle.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    const res = await execute(() =>
      vehicleService.safeUpdateAvailability(vehicle.id, nextStatus),
    );
    if (res.success && res.data) {
      setVehicle(res.data);
    }
  };

  if (isLoading) {
    return (
      <div
        data-testid="vehicle-detail-loading"
        className="p-8 text-center font-archivo font-extrabold text-ink"
      >
        <div className="animate-pulse font-archivo text-xs text-ink-muted">
          {vt('m0794aa62e2e0')}
        </div>
      </div>
    );
  }

  if (notFound || !vehicle) {
    return (
      <EmptyState
        title={documentError ? vt('me76ea6f803ac') : vt('m1b8fc02271ef')}
        description={
          documentError
            ? workflowText(documentError)
            : vt('m2eccc1d832ff', { v0: id })
        }
        actionLabel={documentError ? vt('mbd13bebaa8ab') : vt('m95b09dc3e9f8')}
        onAction={() =>
          documentError
            ? void loadData().catch(() => undefined)
            : navigate(ROUTES.VEHICLES)
        }
      />
    );
  }

  const bodyDisplay = vehicle.bodyType
    ? vehicle.bodyType.replace(/_/g, ' ')
    : vt('ma965d25a2e4a');

  return (
    <div
      data-testid="vehicle-detail-page"
      lang={locale}
      className="min-w-0 space-y-5 font-archivo"
    >
      {/* ── Top Header Row ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to={ROUTES.VEHICLES}
            className="mb-1.5 inline-flex items-center gap-1 font-archivo text-[13px] font-bold text-ink-muted no-underline hover:underline"
          >
            {t('back')}
          </Link>

          <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
            {vehicle.registrationNumber}
          </h1>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-archivo text-[13px] font-medium text-ink-muted">
              {bodyDisplay}
            </span>
            <StatusBadge
              status={effectiveAvailability(vehicle, assignments)}
              descriptor={resolveVehicleAvailability(
                effectiveAvailability(vehicle, assignments),
              )}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Availability Control Button (PRD 3.13) */}
          <Button
            variant="secondary"
            data-testid="toggle-availability-btn"
            onClick={handleToggleAvailability}
            isLoading={loading}
            disabled={
              documentError !== null ||
              assignments === null ||
              vehicle.specificationEditLocked !== false ||
              matchingAssignments(vehicle, assignments).length > 0
            }
            className="min-h-11 px-4 text-[12px]"
          >
            {vehicle.status === 'AVAILABLE' ? t('unavailable') : t('available')}
          </Button>

          {/* Maintenance Action Button (Test Case F-3.3) */}
          {vehicle.status !== 'MAINTENANCE' ? (
            <Button
              variant="secondary"
              data-testid="set-maintenance-btn"
              onClick={() => handleUpdateStatus('MAINTENANCE')}
              isLoading={loading}
              disabled={
                documentError !== null ||
                assignments === null ||
                vehicle.specificationEditLocked !== false ||
                matchingAssignments(vehicle, assignments).length > 0
              }
              className="min-h-11 border-amber-600 bg-amber-50 px-3 text-[12px] text-amber-900 hover:bg-amber-100"
            >
              {t('maintenanceAction')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              data-testid="set-available-btn"
              onClick={() => handleUpdateStatus('AVAILABLE')}
              isLoading={loading}
              disabled={
                documentError !== null ||
                assignments === null ||
                vehicle.specificationEditLocked !== false ||
                matchingAssignments(vehicle, assignments).length > 0
              }
              className="min-h-11 border-green-600 bg-green-50 px-3 text-[12px] text-green-900 hover:bg-green-100"
            >
              {t('available')}
            </Button>
          )}

          {/* Edit Button (PRD 3.5) */}
          {!documentError &&
          (vehicle.specificationEditLocked === false ||
            vehicle.missingLengthCompletionAvailable === true) ? (
            <Link
              to={`/vehicles/${encodeURIComponent(vehicle.id)}/edit`}
              data-testid="edit-vehicle-btn"
              className="inline-flex min-h-11 items-center rounded-btn border border-line px-4 text-sm font-semibold underline"
            >
              {vehicle.missingLengthCompletionAvailable
                ? t('completeLength')
                : vt('m18a0c098c7fb')}
            </Link>
          ) : (
            <p className="max-w-sm text-sm text-ink-muted">
              {t('blockedEdit')}
            </p>
          )}
        </div>
      </div>

      <section
        aria-label={t('assignment')}
        className="space-y-2 rounded-card border border-line bg-white p-4 text-sm"
      >
        <h2 className="font-semibold">{t('assignment')}</h2>
        {assignments === null ? (
          <p>{t('assignmentUnknown')}</p>
        ) : matchingAssignments(vehicle, assignments).length === 0 ? (
          <p>{t('noAssignment')}</p>
        ) : (
          matchingAssignments(vehicle, assignments).map((a) => (
            <Link
              key={a.id}
              to={`/assignments/${encodeURIComponent(a.id)}`}
              className="inline-flex min-h-11 items-center font-semibold text-rust underline"
            >
              {a.publicRef || a.transportRequestRef || a.id}
              {a.driverName ? ` · ${a.driverName}` : ''}
            </Link>
          ))
        )}
        {assignments &&
          matchingAssignments(vehicle, assignments).length > 0 && (
            <p className="text-ink-muted">{t('assignmentLock')}</p>
          )}
      </section>
      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />
      <section
        aria-label={vt('mad784603f426')}
        className="mb-4 space-y-2 rounded border border-line p-4"
      >
        <Button
          onClick={() => void reviewRefresh.refresh(true)}
          disabled={reviewRefresh.refreshing}
        >
          {vt('m8b5c036b70a6')}
        </Button>
        <p className="text-xs">
          {vt('mb133524ea245')}{' '}
          {reviewRefresh.lastUpdated || initialCheckedAt
            ? new Date(
                (reviewRefresh.lastUpdated || initialCheckedAt)!,
              ).toLocaleString(workflowLocale)
            : vt('m48d83d403ade')}{' '}
          {vt('m6f325373d167')}
        </p>
        {reviewRefresh.error && (
          <p role="alert">{workflowText(reviewRefresh.error)}</p>
        )}
        {!documentError && (
          <VehicleApprovalSummary
            status={vehicle.verificationStatus}
            documents={documents}
            feedback={finalFeedback}
          />
        )}
        {documentError && <p>{t('documentUnknown')}</p>}
      </section>
      {documentError && (
        <div
          role="alert"
          className="mb-3 rounded-card border border-rust p-3 text-ink"
        >
          {workflowText(documentError)}{' '}
          <button
            type="button"
            onClick={() => void reviewRefresh.refresh(true)}
            className="font-bold underline"
          >
            {vt('m942087cc2d41')}
          </button>
        </div>
      )}

      {/* ── Main 2-Column Grid ── */}
      <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-12">
        {/* Left Column: Specifications (5 cols) */}
        <div className="flex flex-col gap-[14px] lg:col-span-5">
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-3 font-archivo text-[13px] font-bold text-ink-muted">
              {t('specs')}
            </div>
            <div className="space-y-0 text-[13.5px]">
              <VehicleCapacity vehicle={vehicle} />
              <p className="my-4 text-sm leading-relaxed text-ink-muted">
                {t('capacityNote')}
              </p>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  {vt('md4f909e62a8f')}
                </span>
                <b className="font-archivo text-[12px] font-bold text-ink">
                  {bodyDisplay}
                </b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  {vt('m7532cfd9fe94')}
                </span>
                <b className="font-archivo font-bold text-ink">
                  {vehicle.makeModel || t('unknown')}
                </b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  {vt('m514dd744b7ba')}
                </span>
                {vehicle.associatedDriverName ? (
                  <Link
                    to={`/drivers/${encodeURIComponent(vehicle.associatedDriverId || vehicle.associatedDriverName)}`}
                    className="font-archivo font-bold text-rust hover:underline"
                  >
                    {vehicle.associatedDriverName}
                  </Link>
                ) : (
                  <span className="font-archivo text-ink-muted">
                    {vt('mfe40c2ba3e03')}
                  </span>
                )}
              </div>
              {vehicle.activeTripRef && (
                <div className="flex justify-between py-2.5">
                  <span className="font-archivo font-medium text-ink-muted">
                    {vt('m6fc535631935')}
                  </span>
                  <b className="font-archivo font-bold text-rust">
                    {vehicle.activeTripRef}
                  </b>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Compliance Documents (7 cols) (PRD 3.8 & PRD 3.10) */}
        <div className="flex flex-col gap-[14px] lg:col-span-7">
          <section
            aria-labelledby="vehicle-actions-title"
            data-testid="vehicle-action-queue"
            className="space-y-3 rounded-card border border-line bg-white p-5"
          >
            <h2 id="vehicle-actions-title" className="text-lg font-bold">
              {t('needsAction')}
            </h2>
            <p className="text-sm text-ink-muted">{t('actionHelp')}</p>
            {vehicle.maxCargoLengthM == null && (
              <div className="text-sm">
                <p>
                  {t('length')}: {t('unknown')}
                </p>
                {!documentError &&
                (vehicle.specificationEditLocked === false ||
                  vehicle.missingLengthCompletionAvailable === true) ? (
                  <Link
                    className="inline-flex min-h-11 items-center font-semibold text-rust underline"
                    to={`/vehicles/${encodeURIComponent(vehicle.id)}/edit`}
                  >
                    {t('completeLength')}
                  </Link>
                ) : (
                  <p>{t('blockedEdit')}</p>
                )}
              </div>
            )}
            {documentError ? (
              <p>{t('documentUnknown')}</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {requiredDocStatus
                  .filter(
                    (r) =>
                      r.isMissing ||
                      !r.isVerified ||
                      (r.uploadedDoc && documentExpired(r.uploadedDoc)),
                  )
                  .map((r) => (
                    <li
                      key={r.kind}
                      data-testid={`document-action-${r.kind}`}
                      className="rounded-btn border border-line p-3"
                    >
                      <p className="font-semibold">{workflowText(r.label)}</p>
                      <p>
                        {r.uploadedDoc
                          ? documentExpired(r.uploadedDoc)
                            ? t('expired')
                            : workflowText(
                                resolveDocumentStatus(
                                  r.uploadedDoc.verificationStatus,
                                ).label,
                              )
                          : t('missing')}
                      </p>
                      {r.uploadedDoc?.rejectionReason && (
                        <p className="mt-1 break-words whitespace-pre-wrap">
                          {r.uploadedDoc.rejectionReason}
                        </p>
                      )}
                      {r.uploadedDoc && (
                        <p className="mt-1 text-ink-muted">
                          {t('expiry')}:{' '}
                          {r.uploadedDoc.reviewState?.manualReview?.expiresOn ??
                            r.uploadedDoc.expiresAt ??
                            t('unknown')}
                        </p>
                      )}
                      <Link
                        className="inline-flex min-h-11 items-center font-semibold text-rust underline"
                        to={`/vehicles/${encodeURIComponent(vehicle.id)}/upload?kind=${r.kind}`}
                      >
                        {r.isMissing ? t('upload') : vt('mc06b4fee7079')}
                      </Link>
                    </li>
                  ))}
              </ul>
            )}
          </section>
          {/* Independent Admin review status. */}
          {hasPendingDocs && (
            <div
              data-testid="admin-review-banner"
              className="flex flex-col justify-between gap-3 rounded-card border-2 border-[#D97706] bg-[#FFF8E6] p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 font-archivo text-xs font-bold text-[#904D00]">
                    {vt('mb9b310bddbf7')}
                  </span>
                </div>
                <p className="m-0 mt-1 font-archivo text-xs leading-snug text-[#78350F]">
                  {BRAND_CONFIG.name} {vt('m890f1816633b')} {BRAND_CONFIG.name}{' '}
                  {vt('mb357da0cc95d')}
                </p>
              </div>
            </div>
          )}

          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-archivo text-[13px] font-bold text-ink-muted">
                  {t('compliance')}
                </span>
                <span className="rounded border border-line bg-sand-canvas px-2 py-0.5 font-archivo text-[13px] font-bold text-ink">
                  {documentError ? '—' : verifiedCount} {vt('m9fc47a3d1fae')}
                </span>
              </div>
              <Link
                to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload`}
                data-testid="upload-document-btn"
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-ink bg-rust px-3.5 font-archivo text-[13px] font-extrabold text-white no-underline hover:opacity-95"
              >
                {t('uploadDocument')}
              </Link>
            </div>

            <div className="min-w-0">
              <table
                data-testid="vehicle-compliance-table"
                className="block w-full border-collapse text-left sm:table"
              >
                <thead className="hidden sm:table-header-group">
                  <tr className="border-b border-line">
                    <th className="w-[34%] pb-2.5 font-archivo text-[13px] font-bold text-ink-muted">
                      {vt('me044a0efdb8e')}
                    </th>
                    <th className="w-[28%] pb-2.5 font-archivo text-[13px] font-bold text-ink-muted">
                      {vt('m0a56276488cf')}
                    </th>
                    <th className="w-[14%] pb-2.5 font-archivo text-[13px] font-bold whitespace-normal text-ink-muted">
                      {vt('m3994e32df93d')}
                    </th>
                    <th className="w-[24%] min-w-[180px] pb-2.5 text-right font-archivo text-[13px] font-bold whitespace-normal text-ink-muted">
                      {vt('m61b46388091b')}
                    </th>
                  </tr>
                </thead>
                <tbody className="block sm:table-row-group">
                  {/* 1. Mandatory Regulatory Compliance Documents */}
                  {!documentError &&
                    requiredDocStatus.map((item) => {
                      const doc = item.uploadedDoc;
                      const uploadDate = doc?.uploadedAt
                        ? new Date(doc.uploadedAt).toLocaleDateString(
                            workflowLocale,
                            {
                              timeZone: 'Asia/Kolkata',
                              day: '2-digit',
                              month: 'short',
                            },
                          )
                        : '—';

                      return (
                        <React.Fragment key={item.kind}>
                          <tr className="grid gap-2 border-b border-line/60 py-4 sm:table-row sm:py-0">
                            <td className="py-1 pr-2 align-middle sm:py-3">
                              <div className="font-archivo text-[13px] font-bold text-ink">
                                {workflowText(item.label)}
                              </div>
                              <div className="font-archivo text-[13px] text-ink-muted">
                                {workflowText(item.description)}
                              </div>
                            </td>
                            <td
                              className="py-3 pr-2 align-middle font-archivo text-[12px] [overflow-wrap:anywhere] break-all text-ink"
                              title={doc ? doc.fileName : undefined}
                            >
                              {doc ? (
                                doc.fileName
                              ) : (
                                <span className="text-ink-muted italic">
                                  {vt('mda13a43b46b9')}
                                </span>
                              )}
                            </td>
                            <td className="py-1 pr-2 align-middle text-sm text-ink-muted sm:py-3">
                              {uploadDate}
                              {doc && (
                                <p>
                                  {t('expiry')}:{' '}
                                  {doc.reviewState?.manualReview?.expiresOn ??
                                    doc.expiresAt ??
                                    t('unknown')}
                                </p>
                              )}
                            </td>
                            <td className="py-1 text-right align-middle whitespace-normal sm:py-3">
                              {doc ? (
                                <div className="flex flex-col items-start gap-2 sm:items-end">
                                  <StatusBadge
                                    status={doc.verificationStatus}
                                    descriptor={resolveDocumentStatus(
                                      doc.verificationStatus,
                                    )}
                                  />
                                  <VehicleDocumentPreview
                                    key={doc.id}
                                    doc={doc}
                                    businessId={businessId}
                                  />
                                  <details className="max-w-sm text-left whitespace-normal">
                                    <summary className="cursor-pointer text-xs font-semibold">
                                      {vt('m1640b0da3e69')}
                                    </summary>
                                    <DocumentDecision state={doc.reviewState} />
                                  </details>
                                  {doc.verificationStatus === 'EXPIRED' && (
                                    <Link
                                      to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload?kind=${item.kind}`}
                                      className="underline"
                                    >
                                      {vt('mc06b4fee7079')}
                                    </Link>
                                  )}
                                </div>
                              ) : (
                                <div className="inline-flex items-center justify-end gap-2 whitespace-normal">
                                  <span className="inline-flex shrink-0 items-center rounded border border-amber-300 bg-amber-100 px-2 py-0.5 font-archivo text-[13px] font-bold whitespace-normal text-amber-800">
                                    {vt('m373dbf1197d7')}
                                  </span>
                                  <Link
                                    to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload?kind=${item.kind}`}
                                    data-testid={`upload-required-doc-${item.kind}`}
                                    className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-md bg-rust px-2.5 font-archivo text-[13px] leading-none font-extrabold tracking-wider whitespace-normal text-white no-underline shadow-2xs hover:bg-rust-hover"
                                  >
                                    {t('upload')}
                                  </Link>
                                </div>
                              )}
                            </td>
                          </tr>
                          {/* Rejection reason note (PRD 3.10) */}
                          {doc &&
                            ['REJECTED', 'SUSPECTED_FORGERY'].includes(
                              doc.verificationStatus,
                            ) &&
                            doc.rejectionReason && (
                              <tr className="border-b border-red-interlock/30 bg-[#FBE3E1]/40">
                                <td
                                  colSpan={4}
                                  className="flex flex-wrap items-center justify-between px-3 py-2 font-archivo text-xs text-red-interlock"
                                >
                                  <div>
                                    <span className="font-bold">
                                      {vt('mc909a6b6648b')}
                                    </span>{' '}
                                    {doc.rejectionReason}
                                  </div>
                                  <Link
                                    to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload?kind=${item.kind}`}
                                    className="ml-2 text-[13px] font-bold text-rust underline"
                                  >
                                    {vt('mc06b4fee7079')}
                                  </Link>
                                </td>
                              </tr>
                            )}
                        </React.Fragment>
                      );
                    })}

                  {/* 2. Additional Fleet Documents (Permits, duplicate scans) */}
                  {additionalDocuments.length > 0 && (
                    <>
                      <tr>
                        <td
                          colSpan={4}
                          className="border-y border-line bg-sand-canvas/50 px-2 pt-4 pb-2 font-archivo text-[13px] font-bold text-ink-muted"
                        >
                          {vt('m0b7f8116eacb')}
                          {additionalDocuments.length})
                        </td>
                      </tr>
                      {additionalDocuments.map((doc) => {
                        const kindLabel = doc.kind.replace(/_/g, ' ');
                        const uploadDate = doc.uploadedAt
                          ? new Date(doc.uploadedAt).toLocaleDateString(
                              workflowLocale,
                              {
                                day: '2-digit',
                                month: 'short',
                              },
                            )
                          : '—';

                        return (
                          <React.Fragment key={doc.id}>
                            <tr className="grid gap-2 border-b border-line/60 py-4 sm:table-row sm:py-0">
                              <td className="py-1 pr-2 align-middle font-archivo text-[13px] font-bold text-ink sm:py-3">
                                {kindLabel}
                              </td>
                              <td
                                className="py-3 pr-2 align-middle font-archivo text-[12px] [overflow-wrap:anywhere] break-all text-ink"
                                title={doc.fileName}
                              >
                                {doc.fileName}
                              </td>
                              <td className="py-1 pr-2 align-middle font-archivo text-[12px] whitespace-normal text-ink-muted sm:py-3">
                                {uploadDate}
                              </td>
                              <td className="py-1 text-right align-middle whitespace-normal sm:py-3">
                                <div className="flex items-center justify-end">
                                  <VehicleDocumentPreview
                                    key={doc.id}
                                    doc={doc}
                                    businessId={businessId}
                                  />
                                  <StatusBadge
                                    status={doc.verificationStatus}
                                    descriptor={resolveDocumentStatus(
                                      doc.verificationStatus,
                                    )}
                                  />
                                  <VehicleDocumentPreview
                                    key={doc.id}
                                    doc={doc}
                                    businessId={businessId}
                                  />
                                  <details className="max-w-sm text-left whitespace-normal">
                                    <summary className="cursor-pointer text-xs font-semibold">
                                      {vt('m1640b0da3e69')}
                                    </summary>
                                    <DocumentDecision state={doc.reviewState} />
                                  </details>
                                </div>
                              </td>
                            </tr>
                            {doc.verificationStatus === 'REJECTED' &&
                              doc.rejectionReason && (
                                <tr className="border-b border-red-interlock/30 bg-[#FBE3E1]/40">
                                  <td
                                    colSpan={4}
                                    className="px-3 py-2 font-archivo text-xs text-red-interlock"
                                  >
                                    <span className="font-bold">
                                      {vt('mc909a6b6648b')}
                                    </span>{' '}
                                    {doc.rejectionReason}
                                  </td>
                                </tr>
                              )}
                          </React.Fragment>
                        );
                      })}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleDetailPage;
