'use client';
import {
  DOCUMENT_MAX_BYTES,
  packetDocumentPath,
  isPacketPdfPath,
  isPartyEwayFilePath,
  validateDocumentFile,
} from '@vt/api-contract/document-file-policy';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export interface PacketDocument {
  kind: string;
  status: string;
  source: string;
  official: boolean;
  issuerBusinessId: string | null;
  version: number | null;
  documentId: string | null;
  expiresAt: string | null;
  downloadUrl: string | null;
  notice: string;
}
interface Packet {
  tripId: string;
  revision: string;
  generatedAt: string;
  consignments: {
    consignmentId: string;
    consignmentRef: string;
    documents: PacketDocument[];
  }[];
}
export function canDownloadDocument(
  doc: PacketDocument,
  consignmentId?: string,
) {
  try {
    packetDocumentPath(doc, consignmentId);
    return true;
  } catch {
    return false;
  }
}
export async function fetchPacketFile(path: string) {
  if (!isPacketPdfPath(path) && !isPartyEwayFilePath(path))
    throw Error('Invalid document link. Refresh the packet.');
  const blob = await httpClient.get<Blob>(path, {
    responseType: 'blob',
    redirect: 'error',
  });
  if (blob.size > DOCUMENT_MAX_BYTES)
    throw Error('Invalid or oversized document response.');
  const format = validateDocumentFile(
    new Uint8Array(await blob.arrayBuffer()),
    blob.type,
    isPartyEwayFilePath(path),
  );
  return { blob, ...format };
}
export async function fetchPacketPdf(path: string) {
  if (!isPacketPdfPath(path))
    throw Error('Invalid document link. Refresh the packet.');
  return (await fetchPacketFile(path)).blob;
}
export function FleetTripPacket({ tripId }: { tripId: string }) {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  if (!userId || !businessId || !/^[0-9a-f-]{36}$/i.test(tripId)) return null;
  return (
    <TripPacket
      key={`${userId}:${businessId}:${tripId}`}
      tripId={tripId}
      userId={userId}
      businessId={businessId}
    />
  );
}
function TripPacket({
  tripId,
  userId,
  businessId,
}: {
  tripId: string;
  userId: string;
  businessId: string;
}) {
  const workflowLocale = useWorkflowLocale();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['fleet', 'document-packet', userId, businessId, tripId],
    queryFn: async () => {
      const trip = await httpClient.get<{
        id: string;
        owner_business_id: string;
      }>(`/api/v1/trips/${tripId}`);
      if (trip.id !== tripId || trip.owner_business_id !== businessId)
        throw new Error(
          'This trip does not belong to the selected Fleet workspace.',
        );
      const packet = await httpClient.get<Packet>(
        `/api/v1/trips/${tripId}/document-packet`,
      );
      if (
        packet.tripId !== tripId ||
        !packet.revision ||
        !Array.isArray(packet.consignments)
      )
        throw new Error('Invalid packet response.');
      return packet;
    },
    retry: false,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<{
    url: string;
    revision: string;
    filename: string;
    label: string;
    extension: string;
    expiresAt: number;
  } | null>(null);
  const lock = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!prepared) return;
    const timer = setTimeout(
      () => setPrepared(null),
      Math.max(0, prepared.expiresAt - Date.now()),
    );
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(prepared.url);
    };
  }, [prepared]);
  const prepare = async (documentId?: string) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setPrepared(null);
    try {
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Workspace changed. Reopen the trip.');
      const refreshed = await query.refetch();
      if (refreshed.isError || !refreshed.data)
        throw new Error(
          'Refresh failed. No file prepared; retry when access is restored.',
        );
      const packet = refreshed.data;
      const doc = documentId
        ? packet.consignments
            .flatMap((c) => c.documents)
            .find((d) => d.documentId === documentId)
        : undefined;
      if (
        documentId &&
        (!doc ||
          !canDownloadDocument(
            doc,
            packet.consignments.find((c) => c.documents.includes(doc))
              ?.consignmentId,
          ))
      )
        throw new Error(
          'This document is missing, expired, restricted or superseded. Refresh the packet.',
        );
      const file = await fetchPacketFile(
        doc
          ? packetDocumentPath(
              doc,
              packet.consignments.find((c) => c.documents.includes(doc))
                ?.consignmentId,
            )
          : `/api/v1/trips/${tripId}/document-packet/pdf`,
      );
      if (doc && !canDownloadDocument(doc))
        throw Error('Document expired during download. Refresh the packet.');
      if (
        !mounted.current ||
        apiOwnerRepository.getActiveBusinessId() !== businessId
      )
        return;
      setPrepared({
        url: URL.createObjectURL(file.blob),
        revision: packet.revision,
        filename: `trip-${tripId}-${documentId || 'packet'}.${file.extension}`,
        extension: file.extension,
        label: doc ? doc.kind.replace(/_/g, ' ') : 'Trip packet',
        expiresAt: Math.min(
          Date.now() + 5 * 60_000,
          doc?.expiresAt ? Date.parse(doc.expiresAt) : Infinity,
        ),
      });
    } catch (error) {
      if (mounted.current)
        setError(
          error instanceof Error ? error.message : 'Document unavailable.',
        );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const current =
    prepared &&
    prepared.revision === query.data?.revision &&
    !query.isFetching &&
    !query.isError &&
    prepared.expiresAt > Date.now()
      ? prepared
      : null;
  return (
    <section
      aria-label={vt('md74c390d0249')}
      className="rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">{vt('md74c390d0249')}</h2>
      <p className="text-sm text-ink-muted">{vt('m9d437d4a9635')}</p>
      {query.isPending && <p role="status">{vt('md4db73d6b191')}</p>}
      {query.isError && (
        <p role="alert">
          {query.error instanceof Error
            ? workflowError(query.error)
            : vt('mf3334df3d75c')}
        </p>
      )}
      <div className="my-3 flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={query.isFetching || busy}
          onClick={() => {
            setPrepared(null);
            void query.refetch();
          }}
        >
          {vt('m761647a959c6')}
        </Button>
        <Button
          disabled={!query.data || query.isError || query.isFetching || busy}
          onClick={() => void prepare()}
        >
          {busy ? vt('m673d99fc45ab') : vt('m4698ba5cec69')}
        </Button>
      </div>
      {!!error && <p role="alert">{workflowError(error)}</p>}
      {current && (
        <div role="status" className="flex flex-wrap gap-4">
          <span>
            {current.label} {current.extension.toUpperCase()}{' '}
            {vt('mdc0dfabde626')}
          </span>
          <a
            href={current.url}
            onClick={(e) => {
              if (
                current.expiresAt <= Date.now() ||
                apiOwnerRepository.getActiveBusinessId() !== businessId
              ) {
                e.preventDefault();
                setPrepared(null);
                setError(
                  'Prepared file expired or workspace changed. Refresh the packet.',
                );
              }
            }}
            download={current.filename}
            className="underline"
          >
            {vt('md6eafe823591')} {current.extension.toUpperCase()}
          </a>
          <a
            href={current.url}
            onClick={(e) => {
              if (
                current.expiresAt <= Date.now() ||
                apiOwnerRepository.getActiveBusinessId() !== businessId
              ) {
                e.preventDefault();
                setPrepared(null);
                setError(
                  'Prepared file expired or workspace changed. Refresh the packet.',
                );
              }
            }}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {vt('med077f3d8125')}{' '}
            {current.extension === 'pdf' ? 'PDF' : vt('m6105d6cc76af')}{' '}
            {vt('m21d415382eaf')}
          </a>
          <span className="text-sm">{vt('m741f00353095')}</span>
        </div>
      )}
      {!query.isError &&
        query.data?.consignments.map((c) => (
          <div key={c.consignmentId} className="mt-4 border-t border-line pt-3">
            <h3 className="font-bold">{c.consignmentRef}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {c.documents.map((doc, index) => (
                <li
                  key={`${doc.kind}-${index}`}
                  className="rounded border border-line p-3"
                >
                  <p className="font-bold">
                    {doc.kind.replace(/_/g, ' ')} ·{' '}
                    {doc.status.replace(/_/g, ' ')}
                  </p>
                  <p>{doc.notice}</p>
                  <p className="text-sm break-words">
                    {vt('mc707ee4ecc24')} {doc.source.replace(/_/g, ' ')}{' '}
                    {vt('mbde4bc281c2d')} {doc.version ?? vt('m6c37935f2aea')}{' '}
                    {vt('m091a93e732a2')}{' '}
                    {doc.issuerBusinessId || vt('m1c9e6f54a903')}
                  </p>
                  {doc.expiresAt && (
                    <p className="text-sm">
                      {vt('m8353d67bd934')}{' '}
                      {new Date(doc.expiresAt).toLocaleString(workflowLocale)}
                    </p>
                  )}
                  {canDownloadDocument(doc, c.consignmentId) && (
                    <Button
                      className="mt-2 min-h-11"
                      variant="outline"
                      disabled={busy || query.isFetching}
                      onClick={() => void prepare(doc.documentId!)}
                    >
                      {vt('mee820467e916')} {doc.kind.replace(/_/g, ' ')}{' '}
                      {doc.source === 'PARTY_SUPPLIED'
                        ? vt('m3b9c358f36f0')
                        : 'PDF'}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
    </section>
  );
}
