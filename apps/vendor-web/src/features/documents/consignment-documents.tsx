'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import {
  documentsService,
  packetPath,
  documentPath,
  availableDocument,
  type DocumentContext,
  type PacketEntry,
} from './service';

type Props = DocumentContext & {
  businessId: string;
  buyerBusinessId: string;
  sellerBusinessId: string;
};
const labels = {
  INVOICE_DRAFT: 'Invoice draft',
  LR_BILTY: 'LR / Bilty',
  E_WAY_BILL: 'E-way evidence',
  E_POD: `${BRAND_CONFIG.name} e-POD`,
};
export function ConsignmentDocuments(props: Props) {
  const { user, status } = useAuth();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  return (
    <ScopedDocuments
      key={`${viewer}:${props.businessId}:${props.tripId}:${props.consignmentId}`}
      {...props}
      viewer={viewer}
    />
  );
}
function ScopedDocuments({ viewer, ...props }: Props & { viewer: string }) {
  const valid = [props.tripId, props.consignmentId, props.orderId].every((id) =>
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id),
  );
  const allowed = Boolean(
    viewer &&
    [props.buyerBusinessId, props.sellerBusinessId].includes(props.businessId),
  );
  const query = useQuery({
    queryKey: [
      'consignment-documents',
      viewer,
      props.businessId,
      props.tripId,
      props.consignmentId,
    ],
    queryFn: () => documentsService.read(props),
    enabled: allowed && valid,
    retry: false,
  });
  return (
    <section
      aria-label="Consignment documents"
      className="mt-4 flex flex-col gap-3 rounded border p-4"
    >
      <h3 className="font-semibold">Consignment documents</h3>
      <p>
        Private {BRAND_CONFIG.name} records. Draft invoices are not issued tax
        invoices; party-supplied e-way evidence is not government verification.
        Missing LR or pending e-POD is never treated as issued.
      </p>
      {!allowed ? (
        <p>Sign in and select this consignment’s Buyer or Seller business.</p>
      ) : !valid ? (
        <p>
          A confirmed trip is required before its document packet is available.
        </p>
      ) : (
        <>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch();
            }}
          >
            Refresh documents
          </Button>
          {query.isPending ? (
            <p role="status">Loading authorized documents…</p>
          ) : query.isError ? (
            <p role="alert">{query.error.message}</p>
          ) : query.data ? (
            <div key={query.data.revision} className="flex flex-col gap-3">
              <p>
                Consignment {query.data.consignments[0].consignmentRef} · Packet
                revision {query.data.revision} · Generated{' '}
                {query.data.generatedAt}
              </p>
              <p>
                The packet contains only this consignment’s authorized drafts
                and proofs plus their status cover. It may be incomplete while a
                delivery or document generation is pending.
              </p>
              <FileActions
                context={props}
                path={`${packetPath(props)}/pdf`}
                label="Consignment packet"
                filename={`vt-packet-${props.consignmentId}`}
                disabled={query.isFetching}
              />
              {query.data.consignments[0].documents.map((e) => (
                <DocumentRow
                  key={e.kind}
                  context={props}
                  entry={e}
                  disabled={query.isFetching}
                />
              ))}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
function DocumentRow({
  context,
  entry: e,
  disabled,
}: {
  context: DocumentContext;
  entry: PacketEntry;
  disabled: boolean;
}) {
  const path = availableDocument(context, e);
  return (
    <article
      aria-label={labels[e.kind]}
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h4 className="font-semibold">{labels[e.kind]}</h4>
      <p>
        Status: {e.status} · Source: {e.source} · Not government-issued or
        officially verified
      </p>
      <p>{e.notice}</p>
      <p>
        Version: {e.version ?? 'Not issued'} · Issuer business:{' '}
        {e.issuerBusinessId ?? 'Not supplied'}
        {e.expiresAt ? ` · Expires ${e.expiresAt}` : ''}
      </p>
      {path ? (
        <FileActions
          context={context}
          path={path}
          label={labels[e.kind]}
          filename={`vt-${e.kind.toLowerCase()}-${e.documentId}`}
          eway={e.kind === 'E_WAY_BILL'}
          disabled={disabled}
        />
      ) : (
        <p>
          No current downloadable document. Refresh after the authorized issuer
          or delivery process completes.
        </p>
      )}
      {e.history?.length ? (
        <details>
          <summary>Previous document versions ({e.history.length})</summary>
          {e.history.map((h) => {
            const expected = documentPath(context, e.kind, h.documentId);
            return (
              <div key={h.documentId} className="mt-2 border-t pt-2">
                <p>
                  Version {h.version} · {h.status} · Historical record, not the
                  current document
                </p>
                {expected && expected === h.downloadUrl ? (
                  <FileActions
                    context={context}
                    path={expected}
                    label={`${labels[e.kind]} historical v${h.version}`}
                    filename={`vt-${e.kind.toLowerCase()}-${h.documentId}`}
                    disabled={disabled}
                  />
                ) : (
                  <p>Historical link unavailable for this consignment.</p>
                )}
              </div>
            );
          })}
        </details>
      ) : (
        <p>No previous versions.</p>
      )}
    </article>
  );
}
function FileActions({
  context,
  path,
  label,
  filename,
  disabled,
  eway = false,
}: {
  context: DocumentContext;
  path: string;
  label: string;
  filename: string;
  disabled: boolean;
  eway?: boolean;
}) {
  const [file, setFile] = useState<{ url: string; extension: string } | null>(
      null,
    ),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const lifetime = useRef({ active: true, url: '' });
  useEffect(() => {
    const current = lifetime.current;
    current.active = true;
    return () => {
      current.active = false;
      if (current.url) URL.revokeObjectURL(current.url);
    };
  }, []);
  const prepare = async () => {
    if (busy || disabled) return;
    setBusy(true);
    setError('');
    setFile(null);
    if (lifetime.current.url) {
      URL.revokeObjectURL(lifetime.current.url);
      lifetime.current.url = '';
    }
    try {
      const blob = await documentsService.file(context, path, eway);
      if (!lifetime.current.active) return;
      if (lifetime.current.url) URL.revokeObjectURL(lifetime.current.url);
      const url = URL.createObjectURL(blob);
      lifetime.current.url = url;
      setFile({
        url,
        extension:
          blob.type === 'application/pdf'
            ? 'pdf'
            : blob.type === 'image/png'
              ? 'png'
              : 'jpg',
      });
    } catch (e) {
      if (lifetime.current.active)
        setError(
          e instanceof Error ? e.message : 'Document could not be opened.',
        );
    } finally {
      if (lifetime.current.active) setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        disabled={disabled || busy}
        onClick={() => {
          void prepare();
        }}
      >
        {busy ? 'Loading document…' : `Prepare ${label} download / print`}
      </Button>
      {file && !disabled && (
        <div className="flex gap-4">
          <a
            className="underline"
            href={file.url}
            download={`${filename}.${file.extension}`}
          >
            Download {label}
          </a>
          <a
            className="underline"
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open {label} to print
          </a>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
