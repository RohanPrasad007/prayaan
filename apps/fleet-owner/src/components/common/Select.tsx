import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
  isLoading?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      options,
      error,
      helperText,
      isLoading = false,
      disabled,
      className,
      id,
      ...props
    },
    ref,
  ) => {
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
          <select
            id={generatedId}
            ref={ref}
            disabled={disabled || isLoading}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${generatedId}-error` : undefined}
            className={twMerge(
              clsx(
                'h-full w-full cursor-pointer appearance-none border-none bg-transparent pr-8 pl-3.5 font-archivo text-sm font-medium text-ink outline-none disabled:cursor-not-allowed disabled:text-ink-muted',
                className,
              ),
            )}
            {...props}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Right indicator: spinner if loading, or custom chevron */}
          <div className="pointer-events-none absolute right-3.5 flex items-center text-ink-muted">
            {isLoading ? (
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
            ) : (
              <span className="font-mono text-xs leading-none font-bold select-none">
                ▼
              </span>
            )}
          </div>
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
            <span>{error}</span>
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

Select.displayName = 'Select';
