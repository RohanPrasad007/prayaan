import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface LoadingBarProps {
  progress?: number; // 0 to 100; if omitted, acts as indeterminate loading bar
  label?: string;
  height?: 'sm' | 'md';
  className?: string;
}

export const LoadingBar: React.FC<LoadingBarProps> = ({
  progress,
  label,
  height = 'md',
  className,
}) => {
  const isIndeterminate = progress === undefined;

  const heightClasses = {
    sm: 'h-2.5',
    md: 'h-3.5',
  };

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
          <span>{label}</span>
          {!isIndeterminate && <span>{Math.round(progress)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={isIndeterminate ? undefined : progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className={twMerge(
          clsx(
            'relative w-full overflow-hidden rounded-chip border border-line bg-surface-subtle',
            heightClasses[height],
            className,
          ),
        )}
      >
        {isIndeterminate ? (
          <div className="animate-indeterminate h-full w-1/3 rounded-chip bg-rust" />
        ) : (
          <div
            className="h-full rounded-chip bg-rust transition-all duration-300 ease-out"
            style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
          />
        )}
      </div>
    </div>
  );
};
