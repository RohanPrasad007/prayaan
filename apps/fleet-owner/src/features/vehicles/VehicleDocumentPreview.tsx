'use client';
import { useEffect, useRef, useState } from 'react';
import {
  DOCUMENT_MAX_BYTES,
  validateDocumentFile,
} from '@vt/api-contract/document-file-policy';
import type { FleetDocument } from '@/models';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import {
  assertFleetSession,
  fleetSessionGeneration,
} from '@/api/client/sessionBoundary';
import { useVehicleMessages } from '@/i18n/vehicles';
export function validateVehicleReadUrl(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    !url.pathname.startsWith('/storage/v1/object/sign/') ||
    !url.searchParams.get('token')
  )
    throw Error('UNTRUSTED_DOCUMENT_URL');
  return url.href;
}
export async function readVehicleFile(
  doc: FleetDocument,
  businessId: string,
  signal: AbortSignal,
) {
  const generation = fleetSessionGeneration();
  const current = () => {
    assertFleetSession(generation);
    if (
      signal.aborted ||
      apiOwnerRepository.getActiveBusinessId() !== businessId
    )
      throw Error('STALE_DOCUMENT_SCOPE');
  };
  const ticket = await httpClient.get<{
    documentId: string;
    signedReadUrl: string;
    expiresInSeconds: number;
  }>(`/api/v1/documents/${encodeURIComponent(doc.id)}/download`);
  current();
  if (
    ticket.documentId !== doc.id ||
    !Number.isFinite(ticket.expiresInSeconds) ||
    ticket.expiresInSeconds <= 0 ||
    ticket.expiresInSeconds > 300
  )
    throw Error('INVALID_DOCUMENT_TICKET');
  const response = await fetch(validateVehicleReadUrl(ticket.signedReadUrl), {
    signal,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get('content-length')) > DOCUMENT_MAX_BYTES
  )
    throw Error('DOCUMENT_UNAVAILABLE');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      current();
      size += value.byteLength;
      if (size > DOCUMENT_MAX_BYTES) throw Error('DOCUMENT_TOO_LARGE');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  current();
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const format = validateDocumentFile(
    bytes,
    response.headers.get('content-type') ?? '',
    true,
  );
  return {
    blob: new Blob([bytes.buffer], { type: format.mimeType }),
    mime: format.mimeType,
  };
}
export function VehicleDocumentPreview({
  doc,
  businessId,
}: {
  doc: FleetDocument;
  businessId: string;
}) {
  const { t } = useVehicleMessages();
  const [file, setFile] = useState<{ url: string; mime: string } | null>(null),
    [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false);
  const flight = useRef<AbortController | null>(null),
    url = useRef<string | null>(null),
    live = useRef(true);
  const close = () => {
    flight.current?.abort();
    flight.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setFile(null);
    setBusy(false);
    setFailed(false);
  };
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      flight.current?.abort();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, [doc.id, businessId]);
  const open = async () => {
    if (flight.current) return;
    const controller = new AbortController();
    flight.current = controller;
    setBusy(true);
    setFailed(false);
    try {
      const result = await readVehicleFile(doc, businessId, controller.signal);
      if (!live.current || controller.signal.aborted) return;
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = URL.createObjectURL(result.blob);
      setFile({ url: url.current, mime: result.mime });
    } catch {
      if (live.current && !controller.signal.aborted) {
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = null;
        setFile(null);
        setFailed(true);
      }
    } finally {
      if (live.current && flight.current === controller) {
        flight.current = null;
        setBusy(false);
      }
    }
  };
  return (
    <div className="w-full space-y-2 text-left text-sm">
      <button
        type="button"
        disabled={busy}
        onClick={() => void open()}
        className="inline-flex min-h-11 items-center font-semibold text-rust underline"
      >
        {busy ? t('previewLoading') : t('preview')}
      </button>
      {failed && (
        <p role="alert" className="text-ink">
          {t('previewFailed')}
        </p>
      )}
      {file && (
        <div className="space-y-3 rounded-btn border border-line bg-white p-3">
          <p className="text-sm text-ink-muted">{t('previewNotice')}</p>
          <p className="font-semibold break-all">{doc.fileName}</p>
          {file.mime === 'application/pdf' ? (
            <object
              aria-label={doc.fileName}
              data={file.url}
              type="application/pdf"
              className="h-80 w-full rounded border border-line"
            >
              <p>{t('download')}</p>
            </object>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- Validated private blob URLs must not enter an image proxy.
            <img
              alt={doc.fileName}
              src={file.url}
              className="max-h-96 w-full object-contain"
              onError={() => setFailed(true)}
            />
          )}
          <div className="flex flex-wrap gap-4">
            <a
              href={file.url}
              download={`${doc.fileName.replace(/\.[^/.]+$/, '')}.${file.mime === 'application/pdf' ? 'pdf' : file.mime === 'image/png' ? 'png' : 'jpg'}`}
              className="inline-flex min-h-11 items-center font-semibold text-rust underline"
            >
              {t('download')}
            </a>
            <button
              type="button"
              onClick={close}
              className="min-h-11 font-semibold underline"
            >
              {t('closePreview')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
