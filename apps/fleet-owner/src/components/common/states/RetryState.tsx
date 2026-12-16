'use client';
import React from 'react';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface RetryStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry: () => void;
  isRetrying?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
  className?: string;
}

export const RetryState: React.FC<RetryStateProps> = ({
  title = 'Could not save. Your entries are kept.',
  description = 'Check your connection and try again.',
  retryLabel = 'Retry',
  onRetry,
  isRetrying = false,
  cancelLabel,
  onCancel,
  className,
}) => {
  const workflowText = useWorkflowPresentation();

  return (
    <div
      role="alert"
      className={twMerge(
        clsx(
          'box-border flex min-h-[160px] flex-col justify-between rounded-card border border-red-interlock/40 bg-alert-red/60 p-5 shadow-sm',
          className,
        ),
      )}
    >
      <div>
        <h2 className="m-0 flex items-start gap-2 font-archivo text-[14px] font-extrabold text-ink">
          <span className="shrink-0 font-mono text-red-interlock">✕</span>
          <span>{workflowText(title)}</span>
        </h2>
        {description && (
          <p className="m-0 mt-2 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
            {workflowText(description)}
          </p>
        )}
      </div>

      <div className="mt-auto flex items-center gap-2 pt-4">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onRetry}
          isLoading={isRetrying}
        >
          {workflowText(retryLabel)}
        </Button>
        {cancelLabel && onCancel && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
            disabled={isRetrying}
          >
            {cancelLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
