'use client';
import { ApiError } from '@/api/client/apiError';
import { latestDocuments } from '@/models/documentReview';
import { DocumentDecision } from '@/components/common/DocumentDecision';
import { useDocumentReviewRefresh } from '@/hooks/useDocumentReviewRefresh';
import {
  fleetSessionGeneration,
  assertFleetSession,
} from '@/api/client/sessionBoundary';
import { BRAND_CONFIG } from '@/config/brand';
import React, { useCallback, useState, useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useParams, useSearchParams } from '@/lib/navigation';
import { vehicleService, documentService } from '@/services';
import { Vehicle, FleetDocument, DocumentKind } from '@/models';
import { StatusBadge, Button } from '@/components';
import { resolveDocumentStatus } from '@/models/statuses';
import { OperationBanner } from '@/components/common/OperationBanner';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { ROUTES } from '@/routes/paths';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

const documentKinds = [
  'REGISTRATION_CERTIFICATE',
  'FITNESS_CERTIFICATE',
  'INSURANCE_POLICY',
  'POLLUTION_UNDER_CONTROL',
  'NATIONAL_PERMIT',
] as const;

const uploadMetadataSchema = z
  .object({
    kind: z.enum(documentKinds),
    documentNumber: z
      .string()
      .trim()
      .max(80, 'Document number must be 80 characters or fewer.')
      .refine(
        (value) => value.length === 0 || value.length >= 2,
        'Document number must have at least 2 characters.',
      ),
    validUntil: z.union([z.literal(''), z.iso.date()]),
  })
  .superRefine((value, context) => {
    if (value.kind !== 'REGISTRATION_CERTIFICATE' && !value.validUntil) {
      context.addIssue({
        code: 'custom',
        path: ['validUntil'],
        message: 'An expiry date is required for this document.',
      });
    }
  });

type UploadMetadata = z.infer<typeof uploadMetadataSchema>;

export const VehicleUploadPage: React.FC = () => {
  const workflowLocale = useWorkflowLocale();

  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const queryKind = searchParams.get('kind') as DocumentKind | null;

  const initialKind: UploadMetadata['kind'] =
    queryKind && documentKinds.includes(queryKind as UploadMetadata['kind'])
      ? (queryKind as UploadMetadata['kind'])
      : 'REGISTRATION_CERTIFICATE';

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [documents, setDocuments] = useState<FleetDocument[]>([]);
  const initialValidUntil = (() => {
    if (false && initialKind !== 'REGISTRATION_CERTIFICATE') {
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      return nextYear.toISOString().split('T')[0];
    }
    return '';
  })();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<UploadMetadata>({
    resolver: zodResolver(uploadMetadataSchema),
    defaultValues: {
      kind: initialKind,
      documentNumber: '',
      validUntil: initialValidUntil,
    },
  });
  const selectedKind = useWatch({ control, name: 'kind' });
  const validUntil = useWatch({ control, name: 'validUntil' });
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
    type: string;
    raw?: File;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [initialCheckedAt, setInitialCheckedAt] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);

  // Operation state
  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<FleetDocument>();

  const requestVersion = useRef(0);
  const pageLive = useRef(true);
  useEffect(() => {
    pageLive.current = true;
    return () => {
      pageLive.current = false;
    };
  }, []);
  const loadData = useCallback(async () => {
    const version = ++requestVersion.current;
    const session = fleetSessionGeneration();
    const current = () =>
      pageLive.current && version === requestVersion.current;
    if (!id) return;
    let veh: Vehicle | null;
    try {
      veh = await vehicleService.getVehicleById(id);
    } catch (error) {
      if (current()) {
        setDocuments([]);
        setVehicle(null);
        setDocumentError(
          'Could not refresh vehicle access. Retry before uploading.',
        );
      }
      throw error;
    }
    assertFleetSession(session);
    if (!current()) return;
    if (veh) {
      setVehicle(veh);
      setDocumentError(null);
      try {
        const merged = await documentService.getDocumentsForEntity(
          'VEHICLE',
          veh.id,
        );
        assertFleetSession(session);
        if (!current()) return;
        merged.sort((a, b) => {
          const timeA = new Date(a.uploadedAt || a.createdAt || 0).getTime();
          const timeB = new Date(b.uploadedAt || b.createdAt || 0).getTime();
          return timeB - timeA;
        });
        setDocuments(merged);
        setInitialCheckedAt(new Date().toISOString());
      } catch (error) {
        if (!current()) return;
        if (error instanceof ApiError && [401, 403].includes(error.status))
          setVehicle(null);
        setDocuments([]);
        setDocumentError(
          'Could not load documents. Retry to see the current upload and review status.',
        );
        throw error;
      }
    }
  }, [id]);

  useEffect(() => {
    setVehicle(null);
    setDocuments([]);
    void loadData().catch(() => undefined);
  }, [loadData]);

  const reviewRefresh = useDocumentReviewRefresh(
    loadData,
    latestDocuments(documents).some(
      (d) =>
        !d.reviewState?.manualReview ||
        d.reviewState?.entityApproval.ready === false,
    ),
  );
  const currentDocuments = latestDocuments(documents);

  // File selection handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5 MB = 5 * 1024 * 1024 bytes)
    if (file.size > 5 * 1024 * 1024) {
      setSelectedFile(null);
      setFileError('File exceeds maximum limit of 5 MB.');
      return;
    }

    // Validate type (PDF, JPG, PNG)
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setSelectedFile(null);
      setFileError(
        'Format not supported. Only PDF, JPG, and PNG are accepted.',
      );
      return;
    }

    setSelectedFile({
      name: file.name,
      size: file.size,
      type: file.type,
      raw: file,
    });
  };

  // Upload handler (PRD 3.9: Upload sets status to UPLOADED_AWAITING_REVIEW, does NOT claim RC verification)
  const handleUpload = async ({
    kind,
    documentNumber,
    validUntil: expiry,
  }: UploadMetadata) => {
    if (!vehicle || !selectedFile) {
      setFileError('Please choose a file to upload.');
      return;
    }

    const res = await execute(() =>
      documentService.safeUploadDocument({
        entityKind: 'VEHICLE',
        entityId: vehicle.id || vehicle.registrationNumber,
        kind,
        documentNumber: documentNumber.trim() || undefined,
        fileName: selectedFile.name,
        fileSizeBytes: selectedFile.size,
        mimeType: selectedFile.type,
        rawFile: selectedFile.raw,
        expiresAt: expiry ? new Date(expiry).toISOString() : undefined,
        verificationStatus: 'UPLOADED_AWAITING_REVIEW',
      } as any),
    );

    if (res.success && res.data) {
      setSelectedFile(null);
      await loadData();
    }
  };

  const backUrl = vehicle
    ? `/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}`
    : ROUTES.VEHICLES;

  return (
    <div data-testid="vehicle-upload-page" className="space-y-[14px]">
      {/* ── Top Header ── */}
      <div>
        <Link
          to={backUrl}
          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
        >
          {vt('m9d272a342ca6')} {vehicle ? vehicle.registrationNumber : ''}
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
          {vt('mf69d271b7cda')}
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[14px] font-medium text-ink-muted">
          {vt('m46ccff70fae4')}
        </p>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />
      <section
        aria-label={vt('mad784603f426')}
        className="mb-4 space-y-2 rounded border border-line p-4"
      >
        <Button
          type="button"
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
            : vt('m48d83d403ade')}
        </p>
        {reviewRefresh.error && <p role="alert">{reviewRefresh.error}</p>}
        <DocumentDecision state={currentDocuments[0]?.reviewState} entity />
      </section>
      {documentError && (
        <div
          role="alert"
          className="rounded-card border border-rust p-3 text-ink"
        >
          {documentError}{' '}
          <button
            type="button"
            onClick={() => void reviewRefresh.refresh(true)}
            className="font-bold underline"
          >
            {vt('m942087cc2d41')}
          </button>
        </div>
      )}

      {/* ── Main Upload & Review Grid ── */}
      <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-12">
        {/* Left Column: Upload Form (6 cols) */}
        <form
          onSubmit={(event) => void handleSubmit(handleUpload)(event)}
          className="space-y-4 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-6"
        >
          <div className="font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
            {vt('m731c409c092a')}
          </div>

          {/* Document Kind Selector */}
          <Field data-invalid={!!errors.kind} className="gap-0">
            <FieldLabel
              htmlFor="upload-doc-kind"
              className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink uppercase"
            >
              {vt('m31da7fe21683')}
            </FieldLabel>
            <select
              id="upload-doc-kind"
              data-testid="upload-doc-kind-select"
              aria-invalid={!!errors.kind}
              {...register('kind', {
                onChange: (event) => {
                  const newKind = event.target.value as DocumentKind;
                  if (
                    false &&
                    newKind !== 'REGISTRATION_CERTIFICATE' &&
                    !validUntil
                  ) {
                    const nextYear = new Date();
                    nextYear.setFullYear(nextYear.getFullYear() + 1);
                    setValue(
                      'validUntil',
                      nextYear.toISOString().split('T')[0],
                    );
                  }
                },
              })}
              className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-archivo text-[13px] font-bold text-ink outline-none focus:border-rust"
            >
              <option value="REGISTRATION_CERTIFICATE">
                {vt('mdb08393d69cc')}
              </option>
              <option value="INSURANCE_POLICY">{vt('m7c8f4299ccac')}</option>
              <option value="FITNESS_CERTIFICATE">{vt('m66e0c74cb115')}</option>
              <option value="POLLUTION_UNDER_CONTROL">
                {vt('m26ec799beef6')}
              </option>
              <option value="NATIONAL_PERMIT">{vt('m155fd8470759')}</option>
            </select>
            {errors.kind && (
              <FieldError
                errors={[errors.kind]}
                className="mt-1 text-xs text-red-interlock"
              />
            )}
          </Field>

          {/* Document Number & Valid Until / Expiry Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field data-invalid={!!errors.documentNumber} className="gap-0">
              <FieldLabel
                htmlFor="upload-doc-number"
                className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink uppercase"
              >
                {vt('mcd56eb1d9c11')}
              </FieldLabel>
              <input
                id="upload-doc-number"
                type="text"
                data-testid="upload-doc-number-input"
                aria-invalid={!!errors.documentNumber}
                {...register('documentNumber')}
                placeholder={vt('m023a83a4d25d')}
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] font-bold text-ink outline-none focus:border-rust"
              />
              {errors.documentNumber && (
                <FieldError
                  errors={[errors.documentNumber]}
                  className="mt-1 text-xs text-red-interlock"
                />
              )}
            </Field>
            <Field data-invalid={!!errors.validUntil} className="gap-0">
              <FieldLabel
                htmlFor="upload-valid-until"
                className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink uppercase"
              >
                {vt('mb252ed966022')}{' '}
                {selectedKind !== 'REGISTRATION_CERTIFICATE'
                  ? '*'
                  : vt('mab052003b0d0')}
              </FieldLabel>
              <input
                id="upload-valid-until"
                type="date"
                data-testid="upload-valid-until-input"
                aria-invalid={!!errors.validUntil}
                {...register('validUntil')}
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] font-bold text-ink outline-none focus:border-rust"
              />
              {errors.validUntil && (
                <FieldError
                  errors={[errors.validUntil]}
                  className="mt-1 text-xs text-red-interlock"
                />
              )}
            </Field>
          </div>

          {/* File Picker / Drag Area (PRD 3.8) */}
          <div>
            <label className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink uppercase">
              {vt('m7000cebe310f')}
            </label>
            <div className="rounded-card border-2 border-dashed border-ink/40 bg-sand-canvas/40 p-6 text-center transition-colors hover:bg-sand-canvas">
              <input
                type="file"
                data-testid="file-upload-input"
                id="file-upload-input"
                onChange={handleFileChange}
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
              />
              <label
                htmlFor="file-upload-input"
                className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-ink px-4 py-2 font-archivo text-[12px] font-extrabold tracking-[0.04em] text-white uppercase hover:bg-[#3D2C22]"
              >
                {vt('mdc6d80e9675e')}
              </label>
              <div className="mt-2 font-archivo text-xs text-ink-muted">
                {vt('m78e70250f1c8')}
              </div>
            </div>

            {/* Selected File Pre-upload Display (PRD 3.8 criteria) */}
            {selectedFile && (
              <div
                data-testid="selected-file-display"
                className="mt-3 flex items-center justify-between rounded-lg border border-line bg-white p-3"
              >
                <div>
                  <div className="font-mono text-[12.5px] font-bold text-ink">
                    {selectedFile.name}
                  </div>
                  <div className="font-mono text-[11px] text-ink-muted">
                    {(selectedFile.size / 1024).toFixed(1)}{' '}
                    {vt('me48db0d11883')}{' '}
                    {selectedFile.type || vt('md6bd8c0aeee8')}
                  </div>
                </div>
                <span className="rounded-md bg-rust/10 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-rust uppercase">
                  {vt('m39237a2057d6')}
                </span>
              </div>
            )}

            {fileError && (
              <div
                data-testid="file-upload-error"
                className="mt-1.5 font-archivo text-xs font-bold text-red-interlock"
              >
                {fileError}
              </div>
            )}
          </div>

          {/* Upload Button */}
          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              data-testid="confirm-upload-btn"
              isLoading={loading}
              className="h-11 w-full text-[12.5px] uppercase"
            >
              {vt('m53351fdc689b')}
            </Button>
            <p className="mt-2 text-center font-archivo text-[11px] text-ink-muted">
              {vt('m990a52a02186')}
            </p>
          </div>
        </form>

        {/* Right Column: Uploaded Documents & Verification (6 cols) */}
        <div className="flex flex-col gap-[14px] lg:col-span-6">
          {/* Compliance Checklist Summary */}
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              <span>{vt('m9e73a37d5c11')}</span>
              <span className="text-rust">
                {
                  [
                    'REGISTRATION_CERTIFICATE',
                    'FITNESS_CERTIFICATE',
                    'INSURANCE_POLICY',
                    'POLLUTION_UNDER_CONTROL',
                  ].filter((k) =>
                    currentDocuments.some(
                      (d) =>
                        d.kind === k &&
                        d.verificationStatus === 'MANUALLY_REVIEWED',
                    ),
                  ).length
                }{' '}
                {vt('m0667220f2acb')}
              </span>
            </div>

            <div className="space-y-2">
              {[
                {
                  kind: 'REGISTRATION_CERTIFICATE' as const,
                  label: 'Registration Certificate (RC)',
                },
                {
                  kind: 'FITNESS_CERTIFICATE' as const,
                  label: 'Fitness Certificate',
                },
                {
                  kind: 'INSURANCE_POLICY' as const,
                  label: 'Insurance Policy',
                },
                {
                  kind: 'POLLUTION_UNDER_CONTROL' as const,
                  label: 'Pollution Certificate (PUC)',
                },
              ].map((req) => {
                const verified = currentDocuments.some(
                  (d) =>
                    d.kind === req.kind &&
                    d.verificationStatus === 'MANUALLY_REVIEWED',
                );
                const pending = currentDocuments.some(
                  (d) =>
                    d.kind === req.kind &&
                    (d.verificationStatus === 'PENDING_REVIEW' ||
                      d.verificationStatus === 'UPLOADED_AWAITING_REVIEW'),
                );
                const isSelected = selectedKind === req.kind;

                return (
                  <button
                    key={req.kind}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setValue('kind', req.kind, { shouldValidate: true });
                      if (
                        req.kind !== 'REGISTRATION_CERTIFICATE' &&
                        !validUntil
                      ) {
                        const nextYear = new Date();
                        nextYear.setFullYear(nextYear.getFullYear() + 1);
                        setValue(
                          'validUntil',
                          nextYear.toISOString().split('T')[0],
                          { shouldValidate: true },
                        );
                      }
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-rust ${
                      isSelected
                        ? 'border-rust bg-rust/5'
                        : 'border-line bg-white hover:border-ink/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs">
                        {verified ? '✅' : pending ? '⏳' : '⚠️'}
                      </span>
                      <span
                        className={`font-archivo text-xs font-bold ${isSelected ? 'text-rust' : 'text-ink'}`}
                      >
                        {workflowText(req.label)}
                      </span>
                    </div>
                    {verified ? (
                      <span className="rounded border border-green-200 bg-green-50 px-2 py-0.5 font-mono text-[10px] font-bold text-green-700">
                        {vt('m91ebdd98ac9e')}
                      </span>
                    ) : pending ? (
                      <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700">
                        {vt('m8e3d9b061e31')}
                      </span>
                    ) : (
                      <span className="rounded border border-amber-300 bg-amber-100/60 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                        {vt('m5475fa35e6d7')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Uploaded Documents List */}
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="mb-3 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              {vt('m9719e9f0fa6f')}
            </div>

            {documents.length === 0 ? (
              <div className="py-4 text-center font-archivo text-xs text-ink-muted">
                {vt('m6a8b64d6b7c2')}
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    data-testid={`doc-item-${doc.id}`}
                    className="flex flex-col gap-1.5 rounded-lg border border-line bg-white p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-archivo text-[13px] font-bold text-ink">
                        {doc.kind.replace(/_/g, ' ')}
                      </span>
                      <StatusBadge
                        status={doc.verificationStatus}
                        descriptor={resolveDocumentStatus(
                          doc.verificationStatus,
                        )}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[11.5px] text-ink-muted">
                      <span>{doc.fileName}</span>
                      <span>
                        {new Date(doc.uploadedAt).toLocaleDateString(
                          workflowLocale,
                        )}
                      </span>
                    </div>
                    {/* Rejection reason note (PRD 3.10) */}
                    <DocumentDecision state={doc.reviewState} />
                    {['REJECTED', 'SUSPECTED_FORGERY', 'EXPIRED'].includes(
                      doc.verificationStatus,
                    ) &&
                      doc.reviewState?.isLatestSubmission !== false && (
                        <Button
                          type="button"
                          onClick={() =>
                            setValue('kind', doc.kind as UploadMetadata['kind'])
                          }
                        >
                          {vt('mc06b4fee7079')}
                        </Button>
                      )}
                    {doc.verificationStatus === 'REJECTED' &&
                      doc.rejectionReason && (
                        <div
                          data-testid={`rejection-note-${doc.id}`}
                          className="mt-1 rounded-md border border-red-interlock bg-[#FBE3E1] p-2 font-archivo text-xs text-red-interlock"
                        >
                          <span className="font-bold">
                            {vt('mc909a6b6648b')}
                          </span>{' '}
                          {doc.rejectionReason}
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compliance Verification Notice */}
          <div className="space-y-2 rounded-card border border-ink/20 bg-[#FAF4EE] p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              <span>ℹ</span> {vt('m476d306ac5da')}
            </div>
            <div className="font-archivo text-xs leading-relaxed text-ink-muted">
              {vt('m1ba38f4dded0')} {BRAND_CONFIG.name} {vt('m9bd4897f2a5f')}{' '}
              {BRAND_CONFIG.name} {vt('m0b66015b007a')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleUploadPage;
