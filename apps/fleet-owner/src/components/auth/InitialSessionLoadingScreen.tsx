'use client';
import React from 'react';
import { LoadingBar } from '@/components/common/LoadingBar';
import { PrayaanLeafLogo } from '@/components/common/PrayaanBrand';
import { BRAND_CONFIG } from '@/config/brand';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export interface InitialSessionLoadingScreenProps {
  message?: string;
  subMessage?: string;
  language?: string;
  controls?: React.ReactNode;
  copy?: { aria: string; portal: string; progress: string; tag: string };
}

/**
 * Initial Session-Loading Screen (PRD 1.1)
 *
 * Displays a visible loading state during application initialization while:
 * 1. Initializing local storage persistence (PRD 0.13).
 * 2. Resolving existing authenticated sessions.
 * 3. Preventing flash of unauthenticated screens.
 */
export const InitialSessionLoadingScreen: React.FC<
  InitialSessionLoadingScreenProps
> = ({
  message = 'INITIALIZING APPLICATION',
  subMessage = 'Resolving local session & verifying workspace security...',
  language,
  controls,
  copy,
}) => {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  return (
    <>
      {controls}
      <div
        role="status"
        aria-busy="true"
        aria-label={copy?.aria ?? vt('mc0e50f116055')}
        lang={language}
        data-testid="initial-session-loading-screen"
        className="box-border flex min-h-screen w-full flex-col items-center justify-center bg-sand-canvas p-4"
      >
        <div className="flex w-full max-w-md flex-col items-center rounded-card border border-line bg-white p-8 text-center shadow-md">
          {/* Brand Header */}
          <div className="mb-1.5 flex items-center gap-2.5">
            <PrayaanLeafLogo size={28} />
            <span className="font-archivo text-[22px] font-extrabold tracking-tight text-ink">
              {BRAND_CONFIG.name}
            </span>
          </div>
          <div className="mb-5 font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            {copy?.portal ?? vt('m6752eded8c92')}
          </div>

          {/* Divider */}
          <div className="mb-6 w-full border-t border-line" />

          {/* Status Message */}
          <div className="mb-1.5 font-archivo text-[15px] font-bold tracking-tight text-ink">
            {workflowText(message)}
          </div>
          <p className="mb-6 max-w-xs font-archivo text-[13px] leading-relaxed font-medium text-ink-muted">
            {workflowText(subMessage)}
          </p>

          {/* Loading Bar Component */}
          <div className="mb-6 w-full">
            <LoadingBar
              label={copy?.progress ?? vt('m410df5f7050a')}
              height="md"
            />
          </div>

          {/* Footer Monospace Tag */}
          <div className="flex items-center gap-2 rounded-chip border border-line bg-surface-subtle px-3.5 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            <span
              className="h-2 w-2 animate-pulse rounded-full bg-sage"
              aria-hidden="true"
            />
            <span>{copy?.tag ?? vt('m79ec1e589b46')}</span>
          </div>
        </div>
      </div>
    </>
  );
};
