'use client';
import React from 'react';
import { Card } from '../Card';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface AccessDeniedStateProps {
  title?: string;
  description?: string;
  badgeText?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const AccessDeniedState: React.FC<AccessDeniedStateProps> = ({
  title = 'Access denied',
  description = 'This page is not available for your workspace.',
  badgeText = 'Denied',
  actionLabel,
  onAction,
  className,
}) => {
  const workflowText = useWorkflowPresentation();

  return (
    <Card
      className={twMerge(
        clsx(
          'box-border flex min-h-[160px] flex-col justify-between p-5',
          className,
        ),
      )}
    >
      <div>
        <h2 className="m-0 mb-1 font-archivo text-[15px] font-extrabold text-ink">
          {workflowText(title)}
        </h2>
        <p className="m-0 mb-4 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
          {workflowText(description)}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between pt-2">
        <Badge variant="error">{workflowText(badgeText)}</Badge>

        {actionLabel && onAction && (
          <Button variant="secondary" size="sm" onClick={onAction}>
            {workflowText(actionLabel)}
          </Button>
        )}
      </div>
    </Card>
  );
};
