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
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m867c5d253201')}
      className="mt-4 flex flex-col gap-3 rounded border p-4"
    >
      <h3 className="font-semibold">{vt('m867c5d253201')}</h3>
      <p>
        {vt('mc63eb6720c6e')} {BRAND_CONFIG.name} {vt('mbd0931836aa8')}
      </p>
      {!allowed ? (
        <p>{vt('m9a79eace5bb6')}</p>
      ) : !valid ? (
        <p>{vt('m131e191a1ab6')}</p>
      ) : (
        <>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch();
            }}
          >
            {vt('m4fccec1a1cb8')}
          </Button>
          {query.isPending ? (
            <p role="status">{vt('mf591d85d8e40')}</p>
          ) : query.isError ? (
            <p role="alert">{workflowError(query.error.message)}</p>
          ) : query.data ? (
            <div key={query.data.revision} className="flex flex-col gap-3">
              <p>
                {vt('mb7b3ed2060cd')}{' '}
                {query.data.consignments[0].consignmentRef}{' '}
                {vt('mc19d80cd55f9')} {query.data.revision}{' '}
                {vt('mb3d1c20081ca')} {query.data.generatedAt}
              </p>
              <p>{vt('mb78a1c0e5cca')}</p>
              <FileActions
                context={props}
                path={`${packetPath(props)}/pdf`}
                label={vt('me89b9e6aa2b4')}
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
  const vt = useWorkflowMessages();

  const path = availableDocument(context, e);
  return (
    <article
      aria-label={labels[e.kind]}
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h4 className="font-semibold">{labels[e.kind]}</h4>
      <p>
        {vt('m755c8b2a9fb1')} {e.status} {vt('m8a02cbb790af')} {e.source}{' '}
        {vt('m7a9ca078c5b1')}
      </p>
      <p>{e.notice}</p>
      <p>
        {vt('m4c5726ee16ee')} {e.version ?? vt('md8fc0ae30df5')}{' '}
        {vt('m7cd58e5e5a78')} {e.issuerBusinessId ?? vt('m8b427d8a72e0')}
        {e.expiresAt ? vt('m71ce28b362f7', { v0: e.expiresAt }) : ''}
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
        <p>{vt('m1f54d51dd62a')}</p>
      )}
      {e.history?.length ? (
        <details>
          <summary>
            {vt('m042d337cc795')}
            {e.history.length})
          </summary>
          {e.history.map((h) => {
            const expected = documentPath(context, e.kind, h.documentId);
            return (
              <div key={h.documentId} className="mt-2 border-t pt-2">
                <p>
                  {vt('mdd167905de0d')} {h.version} · {h.status}{' '}
                  {vt('m8b9242cd746c')}
                </p>
                {expected && expected === h.downloadUrl ? (
                  <FileActions
                    context={context}
                    path={expected}
                    label={vt('m7d33131587b6', {
                      v0: labels[e.kind],
                      v1: h.version,
                    })}
                    filename={`vt-${e.kind.toLowerCase()}-${h.documentId}`}
                    disabled={disabled}
                  />
                ) : (
                  <p>{vt('m884a947588b6')}</p>
                )}
              </div>
            );
          })}
        </details>
      ) : (
        <p>{vt('me018106c5d43')}</p>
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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
        {busy ? vt('md71a0adaa59e') : vt('ma18b0b1395ff', { v0: label })}
      </Button>
      {file && !disabled && (
        <div className="flex gap-4">
          <a
            className="underline"
            href={file.url}
            download={`${filename}.${file.extension}`}
          >
            {vt('md6eafe823591')} {label}
          </a>
          <a
            className="underline"
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {vt('med077f3d8125')} {label} {vt('m21d415382eaf')}
          </a>
        </div>
      )}
      {error && <p role="alert">{workflowError(error)}</p>}
    </div>
  );
}
