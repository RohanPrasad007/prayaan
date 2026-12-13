import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  emphasis?: boolean;
  isLoading?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  emphasis = false,
  isLoading = false,
  ...props
}) => {
  return (
    <div
      className={twMerge(
        clsx(
          'box-border rounded-card bg-white shadow-[0_1px_2px_rgba(17,34,24,0.04),0_4px_12px_rgba(17,34,24,0.03)] transition-colors',
          emphasis ? 'border-2 border-rust' : 'border border-line',
          isLoading && 'animate-pulse opacity-75',
          className,
        ),
      )}
      {...props}
    >
      {isLoading ? (
        <div className="space-y-3 p-4">
          <div className="h-3 w-1/3 rounded-md bg-line/60" />
          <div className="h-8 w-1/2 rounded-md bg-line/40" />
          <div className="h-3 w-2/3 rounded-md bg-line/60" />
        </div>
      ) : (
        children
      )}
    </div>
  );
};
