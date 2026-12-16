'use client';
import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { Loader2 } from 'lucide-react';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive';
  size?: 'sm' | 'md';
  isLoading?: boolean;
  loadingLabel?: string;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingLabel = 'Loading...',
  disabled,
  ...props
}) => {
  const workflowText = useWorkflowPresentation();

  const baseStyles =
    'inline-flex items-center justify-center font-archivo font-bold tracking-[0.01em] border rounded-btn transition-colors focus-visible:outline-none disabled:bg-disabled disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed select-none cursor-pointer';

  const variants = {
    primary:
      'bg-rust border-rust text-white hover:bg-primary-hover hover:border-primary-hover shadow-xs',
    secondary:
      'bg-white border-line text-ink hover:bg-surface-subtle hover:border-[#B6CEC0]',
    destructive:
      'bg-red-interlock border-red-interlock text-white hover:bg-[#991B1B]',
  };

  const sizes = {
    sm: 'h-[36px] px-3.5 text-xs gap-1.5',
    md: 'h-[42px] px-4.5 text-[13.5px] gap-2',
  };

  return (
    <button
      className={twMerge(
        clsx(baseStyles, variants[variant], sizes[size], className),
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="inline-flex items-center gap-2">
          <Loader2
            className="h-4 w-4 animate-spin text-current"
            aria-hidden="true"
          />
          <span>{workflowText(loadingLabel)}</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
};
