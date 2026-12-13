import React from 'react';
import { Card } from '../Card';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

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
          {title}
        </h2>
        <p className="m-0 mb-4 font-archivo text-[12px] leading-relaxed font-medium text-ink-muted">
          {description}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between pt-2">
        <Badge variant="error">{badgeText}</Badge>

        {actionLabel && onAction && (
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </Card>
  );
};
