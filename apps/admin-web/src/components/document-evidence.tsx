'use client';
import { useEffect, useState } from 'react';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';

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
  const { t, language } = useVtNamespace('vtAdminReviews');
  const scope = JSON.stringify([url, mimeType, sizeLimit]);
  const [preview, setPreview] = useState<{
    scope: string;
    source: string | null;
    failed: boolean;
  } | null>(null);
  const source = preview?.scope === scope ? preview.source : null;
  const failed = preview?.scope === scope && preview.failed;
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
        setPreview({ scope, source: objectUrl, failed: false });
      } catch {
        if (!controller.signal.aborted) {
          setPreview({ scope, source: null, failed: true });
          onFailure();
        }
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, mimeType, sizeLimit, onFailure, scope]);
  function previewFailed() {
    setPreview({ scope, source: null, failed: true });
    onFailure();
  }
  if (failed)
    return (
      <p lang={indianLocales[language]} role="alert">
        {t('preview.failed')}
      </p>
    );
  if (!source)
    return (
      <p lang={indianLocales[language]} role="status">
        {t('preview.loading')}
      </p>
    );
  if (mimeType === 'application/pdf')
    return (
      <div lang={indianLocales[language]} className="flex flex-col gap-3">
        <a
          href={source}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          {t('preview.openPdf')}
        </a>
        <iframe
          src={source}
          title={t('preview.pdfTitle')}
          referrerPolicy="no-referrer"
          sandbox=""
          className="h-[36rem] w-full rounded-md border"
          onLoad={onReady}
          onError={previewFailed}
        />
        <p className="text-muted-foreground text-sm">{t('preview.pdfHelp')}</p>
      </div>
    );
  // Private evidence must bypass the Next image optimizer and persistent caching.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={source}
      lang={indianLocales[language]}
      alt={t('preview.image')}
      referrerPolicy="no-referrer"
      className="max-h-[44rem] min-h-72 w-full rounded-xl border bg-slate-50 object-contain sm:min-h-96"
      onLoad={onReady}
      onError={previewFailed}
    />
  );
}
