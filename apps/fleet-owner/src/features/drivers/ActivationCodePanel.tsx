import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/common/Button';
import { useDriverMessages } from '@/i18n/drivers';
export function ActivationCodePanel({
  code,
  expiresInHours,
  modal = false,
}: {
  code: string;
  expiresInHours: number | null;
  modal?: boolean;
}) {
  const { t } = useDriverMessages(),
    live = useRef(false);
  const [copied, setCopied] = useState(false),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    live.current = true;
    setCopied(false);
    setError(false);
    return () => {
      live.current = false;
    };
  }, [code]);
  const copy = async () => {
    if (busy) return;
    setBusy(true);
    setCopied(false);
    setError(false);
    try {
      if (!navigator.clipboard?.writeText) throw Error('Unavailable');
      await navigator.clipboard.writeText(code);
      if (live.current) setCopied(true);
    } catch {
      if (live.current) setError(true);
    } finally {
      if (live.current) setBusy(false);
    }
  };
  return (
    <section
      aria-label={t('activate')}
      className="space-y-4 rounded-lg border border-line bg-sand-canvas p-4"
    >
      <p className="text-sm">
        {expiresInHours != null &&
        Number.isFinite(expiresInHours) &&
        expiresInHours > 0
          ? t('issuedHours', { hours: expiresInHours })
          : t('expiryUnknown')}
      </p>
      <div
        data-testid="driver-activation-code"
        className="rounded-lg border-2 border-dashed border-rust bg-white p-4 font-mono text-xl font-bold tracking-widest break-all select-all"
      >
        {code.match(/.{1,4}/g)?.join(' ') || code}
      </div>
      <p className="text-sm leading-6 text-ink-muted">{t('codeNotice')}</p>
      <Button
        className="min-h-11"
        type="button"
        data-testid={modal ? 'modal-copy-code-btn' : 'copy-activation-code-btn'}
        disabled={busy}
        onClick={() => void copy()}
      >
        {t(copied ? 'copied' : 'copy')}
      </Button>
      {copied && (
        <p
          role="status"
          data-testid={modal ? 'modal-copied-indicator' : 'copied-indicator'}
        >
          {t('copied')}
        </p>
      )}
      {error && <p role="alert">{t('copyError')}</p>}
    </section>
  );
}
