import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface AlertBoxProps {
  variant?: 'error' | 'warning' | 'success' | 'info';
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export const AlertBox: React.FC<AlertBoxProps> = ({
  variant = 'error',
  children,
  icon,
  className,
}) => {
  const variantStyles = {
    error: 'border border-red-interlock/40 bg-alert-red text-chip-error-text',
    warning: 'border border-amber-delay/40 bg-alert-amber text-[#854D0E]',
    success: 'border border-sage/30 bg-chip-success-bg text-chip-success-text',
    info: 'border border-line bg-chip-info-bg text-ink',
  };

  const defaultIcons = {
    error: '✕',
    warning: '▲',
    success: '✓',
    info: 'ℹ',
  };

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={twMerge(
        clsx(
          'box-border flex items-center gap-2.5 rounded-btn px-3.5 py-2.5 font-archivo text-xs font-semibold',
          variantStyles[variant],
          className,
        ),
      )}
    >
      <span className="shrink-0 text-[13px] leading-none" aria-hidden="true">
        {icon ?? defaultIcons[variant]}
      </span>
      <span className="flex-1">{children}</span>
    </div>
  );
};
