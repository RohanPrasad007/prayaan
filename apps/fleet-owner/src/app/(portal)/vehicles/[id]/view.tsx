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
import { BRAND_CONFIG } from '@/config/brand';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { vehicleService, documentService } from '@/services';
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
      isVerified: primary?.verificationStatus === 'MANUALLY_REVIEWED',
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
  const missingDocs = requiredDocStatus.filter((r) => r.isMissing);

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
        pageLive.current && version === requestVersion.current;
      try {
        if (!silent) setIsLoading(true);
        const found = await vehicleService.getVehicleById(id);
        assertFleetSession(session);
        if (!current()) return;
        if (found) {
          setVehicle(found);
          setNotFound(false);
          setDocumentError(null);
          try {
            const [mergedDocs, finalDecision] = await Promise.all([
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
            setDocuments(mergedDocs);
            setFinalFeedback(finalDecision);
            setInitialCheckedAt(new Date().toISOString());
          } catch (error) {
            if (!current()) return;
            if (error instanceof ApiError && [401, 403].includes(error.status))
              setVehicle(null);
            setDocuments([]);
            setFinalFeedback(null);
            setDocumentError(
              'Could not load compliance documents. Retry to see the current review status.',
            );
            throw error;
          }
        } else {
          setNotFound(true);
        }
      } catch (error) {
        if (!current()) return;
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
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
    [id],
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
    if (!vehicle) return;
    const res = await execute(() =>
      vehicleService.safeUpdateAvailability(vehicle.id, status),
    );
    if (res.success && res.data) {
      setVehicle(res.data);
    }
  };

  // Toggle availability (PRD 3.13 & 3.14)
  const handleToggleAvailability = async () => {
    if (!vehicle) return;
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
        <div className="animate-pulse font-mono text-xs tracking-[0.09em] text-ink-muted uppercase">
          LOADING VEHICLE DETAILS...
        </div>
      </div>
    );
  }

  if (notFound || !vehicle) {
    return (
      <EmptyState
        title={
          documentError ? 'Vehicle status unavailable' : 'Vehicle Not Found'
        }
        description={
          documentError || `No fleet vehicle record was found for "${id}".`
        }
        actionLabel={documentError ? 'Retry status' : '← BACK TO FLEET'}
        onAction={() =>
          documentError
            ? void loadData().catch(() => undefined)
            : navigate(ROUTES.VEHICLES)
        }
      />
    );
  }

  const payloadDisplay = vehicle.capacity?.payloadTonnes
    ? `${vehicle.capacity.payloadTonnes.toFixed(1)} t`
    : '—';
  const volumeDisplay = vehicle.capacity?.volumeM3
    ? `${vehicle.capacity.volumeM3} m³`
    : '—';
  const bodyDisplay = vehicle.bodyType
    ? vehicle.bodyType.replace(/_/g, ' ')
    : 'Standard body';

  return (
    <div data-testid="vehicle-detail-page" className="space-y-[14px]">
      {/* ── Top Header Row ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to={ROUTES.VEHICLES}
            className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
          >
            &larr; ALL FLEET VEHICLES
          </Link>

          <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
            {vehicle.registrationNumber}
          </h1>

          <div className="mt-1 flex items-center gap-2">
            <span className="font-archivo text-[13px] font-medium text-ink-muted">
              {vehicle.categoryName || 'Fleet Vehicle'} · {bodyDisplay}
            </span>
            <StatusBadge
              status={vehicle.status}
              descriptor={resolveVehicleAvailability(vehicle.status)}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Availability Control Button (PRD 3.13) */}
          <Button
            variant="secondary"
            data-testid="toggle-availability-btn"
            onClick={handleToggleAvailability}
            isLoading={loading}
            className="h-10 px-4 text-[12px] uppercase"
          >
            {vehicle.status === 'AVAILABLE'
              ? 'MARK UNAVAILABLE'
              : 'MARK AVAILABLE'}
          </Button>

          {/* Maintenance Action Button (Test Case F-3.3) */}
          {vehicle.status !== 'MAINTENANCE' ? (
            <Button
              variant="secondary"
              data-testid="set-maintenance-btn"
              onClick={() => handleUpdateStatus('MAINTENANCE')}
              isLoading={loading}
              className="h-10 border-amber-600 bg-amber-50 px-3 text-[12px] text-amber-900 uppercase hover:bg-amber-100"
            >
              SET MAINTENANCE
            </Button>
          ) : (
            <Button
              variant="secondary"
              data-testid="set-available-btn"
              onClick={() => handleUpdateStatus('AVAILABLE')}
              isLoading={loading}
              className="h-10 border-green-600 bg-green-50 px-3 text-[12px] text-green-900 uppercase hover:bg-green-100"
            >
              SET AVAILABLE
            </Button>
          )}

          {/* Edit Button (PRD 3.5) */}
          <Link
            to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/edit`}
            data-testid="edit-vehicle-btn"
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-btn border border-line bg-transparent px-4 font-archivo text-[12px] font-extrabold tracking-[0.04em] text-ink uppercase no-underline transition-colors hover:bg-sand-canvas"
          >
            EDIT
          </Link>
        </div>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />
      <section
        aria-label="Current document approval"
        className="mb-4 space-y-2 rounded border border-line p-4"
      >
        <Button
          onClick={() => void reviewRefresh.refresh(true)}
          disabled={reviewRefresh.refreshing}
        >
          Refresh review status
        </Button>
        <p className="text-xs">
          Last checked:{' '}
          {reviewRefresh.lastUpdated || initialCheckedAt
            ? new Date(
                (reviewRefresh.lastUpdated || initialCheckedAt)!,
              ).toLocaleString('en-IN')
            : 'Not yet checked'}{' '}
          · Automatic checks are limited; refresh to check again.
        </p>
        {reviewRefresh.error && <p role="alert">{reviewRefresh.error}</p>}
        <VehicleApprovalSummary
          status={vehicle.verificationStatus}
          documents={documents}
          feedback={finalFeedback}
        />
      </section>
      {documentError && (
        <div
          role="alert"
          className="mb-3 rounded-card border border-rust p-3 text-ink"
        >
          {documentError}{' '}
          <button
            type="button"
            onClick={() => void reviewRefresh.refresh(true)}
            className="font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Main 2-Column Grid ── */}
      <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-12">
        {/* Left Column: Specifications (5 cols) */}
        <div className="flex flex-col gap-[14px] lg:col-span-5">
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-3 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              TECHNICAL SPECIFICATIONS
            </div>
            <div className="space-y-0 text-[13.5px]">
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  Payload Capacity
                </span>
                <b className="font-mono font-bold text-ink">{payloadDisplay}</b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  Usable Volume
                </span>
                <b className="font-mono font-bold text-ink">{volumeDisplay}</b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  Usable cargo length
                </span>
                <b className="font-mono font-bold text-ink">
                  {vehicle.maxCargoLengthM == null
                    ? 'Not declared — edit vehicle before package matching'
                    : `${vehicle.maxCargoLengthM} m`}
                </b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  Body Type
                </span>
                <b className="font-archivo text-[12px] font-bold text-ink uppercase">
                  {bodyDisplay}
                </b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  Make &amp; Model
                </span>
                <b className="font-archivo font-bold text-ink">
                  {vehicle.makeModel || 'Tata Heavy Commercial'}
                </b>
              </div>
              <div className="flex justify-between border-b border-dotted border-line py-2.5">
                <span className="font-archivo font-medium text-ink-muted">
                  Associated Driver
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
                    None assigned
                  </span>
                )}
              </div>
              {vehicle.activeTripRef && (
                <div className="flex justify-between py-2.5">
                  <span className="font-archivo font-medium text-ink-muted">
                    Active Assignment
                  </span>
                  <b className="font-mono font-bold text-rust">
                    {vehicle.activeTripRef}
                  </b>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Compliance Documents (7 cols) (PRD 3.8 & PRD 3.10) */}
        <div className="flex flex-col gap-[14px] lg:col-span-7">
          {/* Independent Admin review status. */}
          {hasPendingDocs && (
            <div
              data-testid="admin-review-banner"
              className="flex flex-col justify-between gap-3 rounded-card border-2 border-[#D97706] bg-[#FFF8E6] p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#904D00] uppercase">
                    Pending Admin Verification
                  </span>
                </div>
                <p className="m-0 mt-1 font-archivo text-xs leading-snug text-[#78350F]">
                  {BRAND_CONFIG.name} Admin document review does not check VAHAN
                  or any official registry. An independent {BRAND_CONFIG.name}{' '}
                  Admin must record a manual decision.
                </p>
              </div>
            </div>
          )}

          {/* Missing Required Documents Notice (When no pending reviews, but mandatory certs still missing) */}
          {!hasPendingDocs &&
            missingDocs.length > 0 &&
            vehicle.verificationStatus !== 'VERIFIED' && (
              <div
                data-testid="missing-docs-banner"
                className="flex flex-col justify-between gap-3 rounded-card border-2 border-[#D97706]/70 bg-[#FFF8E6] p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#904D00] uppercase">
                      ⚠️ Mandatory Compliance Incomplete ({missingDocs.length}{' '}
                      of 4 Missing)
                    </span>
                  </div>
                  <p className="m-0 mt-1 font-archivo text-xs leading-snug text-[#78350F]">
                    Government regulations and dispatch safety rules require all
                    4 fleet compliance certificates. Missing:{' '}
                    <span className="font-bold">
                      {missingDocs.map((m) => m.label).join(', ')}
                    </span>
                    . Please upload each required document below.
                  </p>
                </div>
              </div>
            )}

          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                  FLEET COMPLIANCE DOCUMENTS
                </span>
                <span className="rounded border border-line bg-sand-canvas px-2 py-0.5 font-mono text-[10px] font-bold text-ink">
                  {verifiedCount} / 4 CURRENT MANUAL REVIEWS
                </span>
              </div>
              <Link
                to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload`}
                data-testid="upload-document-btn"
                className="inline-flex h-8 items-center justify-center rounded-md border border-ink bg-rust px-3.5 font-archivo text-[11px] font-extrabold tracking-[0.05em] text-white uppercase no-underline hover:opacity-95"
              >
                + UPLOAD DOCUMENT
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line">
                    <th className="w-[34%] pb-2.5 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                      DOCUMENT KIND
                    </th>
                    <th className="w-[28%] pb-2.5 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                      FILE NAME
                    </th>
                    <th className="w-[14%] pb-2.5 font-mono text-[10px] font-bold tracking-[0.09em] whitespace-nowrap text-ink-muted uppercase">
                      UPLOADED
                    </th>
                    <th className="w-[24%] min-w-[180px] pb-2.5 text-right font-mono text-[10px] font-bold tracking-[0.09em] whitespace-nowrap text-ink-muted uppercase">
                      VERIFICATION
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* 1. Mandatory Regulatory Compliance Documents */}
                  {requiredDocStatus.map((item) => {
                    const doc = item.uploadedDoc;
                    const uploadDate = doc?.uploadedAt
                      ? new Date(doc.uploadedAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                        })
                      : '—';

                    return (
                      <React.Fragment key={item.kind}>
                        <tr className="border-b border-line/60">
                          <td className="py-3 pr-2 align-middle">
                            <div className="font-archivo text-[13px] font-bold text-ink">
                              {item.label}
                            </div>
                            <div className="font-mono text-[10.5px] text-ink-muted">
                              {item.description}
                            </div>
                          </td>
                          <td
                            className="max-w-[180px] truncate py-3 pr-2 align-middle font-mono text-[12px] text-ink"
                            title={doc ? doc.fileName : undefined}
                          >
                            {doc ? (
                              doc.fileName
                            ) : (
                              <span className="text-ink-muted italic">
                                Not uploaded
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-2 align-middle font-archivo text-[12px] whitespace-nowrap text-ink-muted">
                            {uploadDate}
                          </td>
                          <td className="py-3 text-right align-middle whitespace-nowrap">
                            {doc ? (
                              <div className="flex flex-col items-end gap-2">
                                <StatusBadge
                                  status={doc.verificationStatus}
                                  descriptor={resolveDocumentStatus(
                                    doc.verificationStatus,
                                  )}
                                />
                                <details className="max-w-sm text-left whitespace-normal">
                                  <summary className="cursor-pointer text-xs font-semibold">
                                    Review details
                                  </summary>
                                  <DocumentDecision state={doc.reviewState} />
                                </details>
                                {doc.verificationStatus === 'EXPIRED' && (
                                  <Link
                                    to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload?kind=${item.kind}`}
                                    className="underline"
                                  >
                                    Upload replacement
                                  </Link>
                                )}
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                                <span className="inline-flex shrink-0 items-center rounded border border-amber-300 bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap text-amber-800 uppercase">
                                  REQUIRED
                                </span>
                                <Link
                                  to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload?kind=${item.kind}`}
                                  data-testid={`upload-required-doc-${item.kind}`}
                                  className="inline-flex h-6 shrink-0 cursor-pointer items-center justify-center rounded-md bg-rust px-2.5 font-archivo text-[10.5px] leading-none font-extrabold tracking-wider whitespace-nowrap text-white uppercase no-underline shadow-2xs hover:bg-rust-hover"
                                >
                                  + UPLOAD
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
                                className="flex items-center justify-between px-3 py-2 font-archivo text-xs text-red-interlock"
                              >
                                <div>
                                  <span className="font-bold">
                                    Rejection note:
                                  </span>{' '}
                                  {doc.rejectionReason}
                                </div>
                                <Link
                                  to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}/upload?kind=${item.kind}`}
                                  className="ml-2 text-[11px] font-bold text-rust uppercase underline"
                                >
                                  Upload replacement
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
                          className="border-y border-line bg-sand-canvas/50 px-2 pt-4 pb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase"
                        >
                          ADDITIONAL FLEET DOCUMENTS (
                          {additionalDocuments.length})
                        </td>
                      </tr>
                      {additionalDocuments.map((doc) => {
                        const kindLabel = doc.kind.replace(/_/g, ' ');
                        const uploadDate = doc.uploadedAt
                          ? new Date(doc.uploadedAt).toLocaleDateString(
                              'en-GB',
                              {
                                day: '2-digit',
                                month: 'short',
                              },
                            )
                          : '—';

                        return (
                          <React.Fragment key={doc.id}>
                            <tr className="border-b border-line/60">
                              <td className="py-3 pr-2 align-middle font-archivo text-[13px] font-bold text-ink">
                                {kindLabel}
                              </td>
                              <td
                                className="max-w-[180px] truncate py-3 pr-2 align-middle font-mono text-[12px] text-ink"
                                title={doc.fileName}
                              >
                                {doc.fileName}
                              </td>
                              <td className="py-3 pr-2 align-middle font-archivo text-[12px] whitespace-nowrap text-ink-muted">
                                {uploadDate}
                              </td>
                              <td className="py-3 text-right align-middle whitespace-nowrap">
                                <div className="flex items-center justify-end">
                                  <StatusBadge
                                    status={doc.verificationStatus}
                                    descriptor={resolveDocumentStatus(
                                      doc.verificationStatus,
                                    )}
                                  />
                                  <details className="max-w-sm text-left whitespace-normal">
                                    <summary className="cursor-pointer text-xs font-semibold">
                                      Review details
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
                                      Rejection note:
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
