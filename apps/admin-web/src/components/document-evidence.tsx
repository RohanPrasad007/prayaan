'use client';
import { useEffect, useState } from 'react';

export function DocumentEvidence({
  url,
  mimeType,
  sizeLimit,
  onReady,
  onFailure,
}: {
  url: string;
  mimeType: string;
  sizeLimit: number;
  onReady: () => void;
  onFailure: () => void;
}) {
  const [source, setSource] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void (async () => {
      try {
        const response = await fetch(url, {
          credentials: 'omit',
          redirect: 'error',
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
        });
        if (
          !response.ok ||
          response.headers.get('content-type')?.split(';')[0] !== mimeType
        )
          throw new Error('Evidence unavailable');
        const blob = await response.blob();
        if (blob.size < 1 || blob.size > Math.min(sizeLimit, 10485760))
          throw new Error('Invalid evidence size');
        if (
          mimeType === 'application/pdf' &&
          (await blob.slice(0, 5).text()) !== '%PDF-'
        )
          throw new Error('Invalid PDF');
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      } catch {
        if (!controller.signal.aborted) onFailure();
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, mimeType, sizeLimit, onFailure]);
  if (!source) return <p role="status">Loading private preview…</p>;
  if (mimeType === 'application/pdf')
    return (
      <div className="flex flex-col gap-3">
        <a
          href={source}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          Open private PDF preview in a new tab
        </a>
        <iframe
          src={source}
          title="Submitted document PDF"
          referrerPolicy="no-referrer"
          sandbox=""
          className="h-[36rem] w-full rounded-md border"
          onLoad={onReady}
          onError={onFailure}
        />
        <p className="text-muted-foreground text-sm">
          If your browser blocks the embedded PDF, open the private preview
          above and inspect it before confirming.
        </p>
      </div>
    );
  // Private evidence must bypass the Next image optimizer and persistent caching.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={source}
      alt="Submitted document evidence"
      referrerPolicy="no-referrer"
      className="max-h-[36rem] max-w-full object-contain"
      onLoad={onReady}
      onError={onFailure}
    />
  );
}
