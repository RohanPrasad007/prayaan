'use client';
import React from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface SuccessStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const SuccessState: React.FC<SuccessStateProps> = ({
  title = 'Assignment confirmed by server',
  description = 'Shown only after backend success.',
  actionLabel,
  onAction,
  className,
}) => {
  const workflowText = useWorkflowPresentation();

  return (
    <Card
      className={twMerge(
        clsx(
          'box-border flex min-h-[160px] flex-col justify-between border-2 border-sage bg-white p-5',
          className,
        ),
      )}
    >
      <div>
        <h2 className="m-0 mb-1 flex items-start gap-1.5 font-archivo text-[14px] font-extrabold text-ink">
          <span className="shrink-0 font-mono font-bold text-sage">✓</span>
          <span>{workflowText(title)}</span>
        </h2>
        {description && (
          <p className="m-0 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
            {workflowText(description)}
          </p>
        )}
      </div>

      {actionLabel && onAction && (
        <div className="mt-auto pt-3">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {workflowText(actionLabel)}
          </Button>
        </div>
      )}
    </Card>
  );
};
