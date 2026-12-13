import React from 'react';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Could not save. Your entries are kept.',
  description,
  retryLabel = 'Retry',
  onRetry,
  isRetrying = false,
  className,
  children,
}) => {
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
          <span>{title}</span>
        </h2>
        {description && (
          <p className="m-0 mt-2 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
            {description}
          </p>
        )}
        {children}
      </div>

      {onRetry && (
        <div className="mt-auto pt-4">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onRetry}
            isLoading={isRetrying}
          >
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
