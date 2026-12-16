'use client';
import React from 'react';
import { Spinner } from '@vt/ui/components/spinner';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface PageLoaderProps {
  message?: string;
  subMessage?: string;
  className?: string;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  message = 'Loading workspace data...',
  subMessage,
  className = '',
}) => {
  const workflowText = useWorkflowPresentation();

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={workflowText(message)}
      className={`my-4 flex min-h-[320px] flex-col items-center justify-center rounded-card border-2 border-dashed border-line bg-sand-canvas/50 p-8 ${className}`}
    >
      <Spinner className="size-10 text-rust" aria-hidden="true" />
      <div className="mt-3 font-archivo text-[14px] font-extrabold tracking-[0.06em] text-ink uppercase">
        {workflowText(message)}
      </div>
      {subMessage && (
        <div className="mt-1 font-mono text-[11px] tracking-wider text-ink-muted uppercase">
          {workflowText(subMessage)}
        </div>
      )}
    </div>
  );
};
