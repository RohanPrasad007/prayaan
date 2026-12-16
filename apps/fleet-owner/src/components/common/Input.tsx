import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowError } from '@/i18n/workflow-messages';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  prefixText?: string;
  icon?: React.ReactNode;
  isLoading?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      prefixText,
      icon,
      isLoading = false,
      disabled,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const workflowError = useWorkflowError();
    const generatedId =
      id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={generatedId}
            className="mb-1.5 block font-mono text-[11px] leading-[14px] font-bold tracking-[0.05em] text-ink-muted uppercase"
          >
            {label}
          </label>
        )}

        <div
          className={clsx(
            'relative box-border flex h-10 items-center rounded-btn border bg-white transition-colors',
            disabled && 'cursor-not-allowed border-line bg-disabled',
            error
              ? 'border-red-interlock'
              : 'border-line focus-within:border-rust focus-within:ring-2 focus-within:ring-[#16A34A]/20',
          )}
        >
          {prefixText && (
            <div className="flex shrink-0 items-center gap-2 pr-2 pl-3.5 select-none">
              <span className="font-mono text-[16px] font-bold text-ink">
                {prefixText}
              </span>
              <span
                className={`h-5 w-[1.5px] ${error ? 'bg-red-interlock' : 'bg-ink'}`}
                aria-hidden="true"
              />
            </div>
          )}

          {icon && (
            <div className="pointer-events-none flex shrink-0 items-center pr-1 pl-3.5 text-ink-muted">
              {icon}
            </div>
          )}

          <input
            id={generatedId}
            ref={ref}
            disabled={disabled || isLoading}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${generatedId}-error` : undefined}
            className={twMerge(
              clsx(
                'h-full w-full border-none bg-transparent px-3.5 font-archivo text-sm font-medium text-ink outline-none placeholder:font-normal placeholder:text-[#C4B7AC] disabled:cursor-not-allowed disabled:text-ink-muted',
                prefixText && 'pl-1',
                className,
              ),
            )}
            {...props}
          />

          {isLoading && (
            <div className="flex items-center pr-3">
              <svg
                className="h-4 w-4 animate-spin text-rust"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                />
              </svg>
            </div>
          )}
        </div>

        {error && (
          <div
            id={`${generatedId}-error`}
            role="alert"
            className="mt-1.5 flex items-center gap-1.5 rounded-card border-2 border-red-interlock bg-alert-red px-3 py-2 font-archivo text-xs font-bold text-chip-error-text"
          >
            <span className="text-[13px] leading-none" aria-hidden="true">
              ✕
            </span>
            <span>{workflowError(error)}</span>
          </div>
        )}

        {!error && helperText && (
          <p className="mt-1 font-archivo text-xs text-ink-muted">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
