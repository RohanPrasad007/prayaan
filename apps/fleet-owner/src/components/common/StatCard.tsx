import React from 'react';
import { Card } from './Card';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  emphasis?: boolean;
  valueColor?: 'rust' | 'ink' | 'red' | 'sage';
  isLoading?: boolean;
  className?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  emphasis = false,
  valueColor = 'ink',
  isLoading = false,
  className,
  onClick,
}) => {
  const colorMap = {
    rust: 'text-rust',
    ink: 'text-ink',
    red: 'text-red-interlock',
    sage: 'text-sage',
  };

  return (
    <Card
      emphasis={emphasis}
      isLoading={isLoading}
      onClick={onClick}
      className={twMerge(
        clsx(
          'p-5',
          onClick && 'cursor-pointer transition-colors hover:border-rust',
          className,
        ),
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="font-mono text-[11px] leading-tight font-bold tracking-[0.06em] text-ink-muted uppercase">
          {title}
        </div>
        {icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-rust">
            {icon}
          </div>
        )}
      </div>
      <div
        className={clsx(
          'my-2 font-archivo text-[32px] leading-[1.1] font-extrabold tabular-nums',
          colorMap[valueColor],
        )}
      >
        {value}
      </div>
      {subtitle && (
        <div className="font-archivo text-xs font-medium text-ink-muted">
          {subtitle}
        </div>
      )}
    </Card>
  );
};
