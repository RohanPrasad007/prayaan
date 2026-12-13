import React from 'react';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ConfirmationStateProps {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  isDestructive?: boolean;
  isLoading?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export const ConfirmationState: React.FC<ConfirmationStateProps> = ({
  title = 'Reject TR-0142?',
  description = 'The request will be declined. Reason is optional.',
  confirmLabel = 'Reject request',
  cancelLabel = 'Keep',
  onConfirm,
  onCancel,
  isDestructive = true,
  isLoading = false,
  className,
  children,
}) => {
  return (
    <div
      className={twMerge(
        clsx(
          'box-border flex min-h-[160px] flex-col justify-between rounded-card border border-line bg-white p-5 shadow-md',
          className,
        ),
      )}
    >
      <div>
        <h2 className="m-0 mb-1 font-archivo text-[15px] font-extrabold tracking-tight text-ink uppercase">
          {title}
        </h2>
        {description && (
          <p className="m-0 mb-4 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
            {description}
          </p>
        )}
        {children}
      </div>

      <div className="mt-auto flex items-center justify-end gap-2 pt-2">
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
        )}
        {onConfirm && (
          <Button
            type="button"
            variant={isDestructive ? 'destructive' : 'primary'}
            size="sm"
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {confirmLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
