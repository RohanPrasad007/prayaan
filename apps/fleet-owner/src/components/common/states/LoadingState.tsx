'use client';
import React from 'react';
import { Card } from '../Card';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface LoadingStateProps {
  title?: string;
  message?: string;
  skeletonLines?: number;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  title = 'Loading',
  message,
  skeletonLines = 3,
  className,
}) => {
  const workflowText = useWorkflowPresentation();

  const widths = ['w-full', 'w-[70%]', 'w-[85%]', 'w-[60%]', 'w-[90%]'];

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
        <h2 className="m-0 mb-4 flex items-center justify-between font-archivo text-[15px] font-extrabold text-ink">
          <span>{workflowText(title)}</span>
          <span className="inline-block h-2 w-2 animate-ping rounded-full bg-rust" />
        </h2>

        <div className="space-y-2.5">
          {Array.from({ length: skeletonLines }).map((_, index) => (
            <div
              key={index}
              className={clsx(
                'h-3.5 animate-pulse rounded-md bg-line/60',
                widths[index % widths.length],
              )}
            />
          ))}
        </div>

        {message && (
          <p className="mt-3 font-archivo text-xs font-medium text-ink-muted">
            {workflowText(message)}
          </p>
        )}
      </div>
    </Card>
  );
};
