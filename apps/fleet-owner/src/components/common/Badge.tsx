import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type ChipVariant = 'success' | 'warning' | 'error' | 'info' | 'new';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: ChipVariant;
  icon?: React.ReactNode;
  title?: string;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'info',
  icon,
  title,
  className,
}) => {
  const base =
    'inline-flex items-center gap-1.5 px-2.5 py-0.5 border rounded-chip font-mono font-bold uppercase text-[10.5px] tracking-[0.04em] whitespace-nowrap';

  const variants: Record<ChipVariant, string> = {
    success:
      'bg-chip-success-bg text-chip-success-text border-chip-success-border',
    warning:
      'bg-chip-warning-bg text-chip-warning-text border-chip-warning-border',
    error: 'bg-chip-error-bg text-chip-error-text border-chip-error-border',
    info: 'bg-chip-info-bg text-chip-info-text border-chip-info-border',
    new: 'bg-chip-new-bg text-chip-new-text border-chip-new-border',
  };

  const defaultIcon = (
    <span
      className={clsx(
        'h-1.5 w-1.5 shrink-0 rounded-full',
        variant === 'success' && 'bg-[#16A34A]',
        variant === 'warning' && 'bg-[#B45309]',
        variant === 'error' && 'bg-[#B91C1C]',
        variant === 'info' && 'bg-[#334155]',
        variant === 'new' && 'bg-[#165B33]',
      )}
    />
  );

  return (
    <span
      title={title}
      className={twMerge(clsx(base, variants[variant], className))}
    >
      {icon ?? defaultIcon}
      {children}
    </span>
  );
};
