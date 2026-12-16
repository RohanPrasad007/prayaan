'use client';
import React from 'react';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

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
  const workflowText = useWorkflowPresentation();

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
          {workflowText(title)}
        </h2>
        {description && (
          <p className="m-0 mb-4 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
            {workflowText(description)}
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
            {workflowText(cancelLabel)}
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
            {workflowText(confirmLabel)}
          </Button>
        )}
      </div>
    </div>
  );
};
