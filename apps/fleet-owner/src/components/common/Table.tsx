'use client';
import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  isLoading?: boolean;
  skeletonRows?: number;
  skeletonCols?: number;
  emptyMessage?: string;
  hasData?: boolean;
}

export const Table: React.FC<TableProps> = ({
  children,
  className,
  isLoading = false,
  skeletonRows = 4,
  skeletonCols = 5,
  emptyMessage,
  hasData = true,
  ...props
}) => {
  const workflowText = useWorkflowPresentation();

  return (
    <div className="w-full overflow-x-auto">
      <table
        className={twMerge(clsx('w-full border-collapse', className))}
        {...props}
      >
        {children}

        {isLoading && (
          <tbody>
            {Array.from({ length: skeletonRows }).map((_, rIndex) => (
              <tr
                key={rIndex}
                className="animate-pulse border-b border-line/60"
              >
                {Array.from({ length: skeletonCols }).map((_, cIndex) => (
                  <td key={cIndex} className="px-3 py-3">
                    <div className="h-3.5 w-full rounded-md bg-line/50" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        )}

        {!isLoading && !hasData && emptyMessage && (
          <tbody>
            <tr>
              <td
                colSpan={skeletonCols}
                className="py-8 text-center font-archivo text-xs font-medium text-ink-muted"
              >
                {workflowText(emptyMessage)}
              </td>
            </tr>
          </tbody>
        )}
      </table>
    </div>
  );
};

export const TableHeader: React.FC<
  React.HTMLAttributes<HTMLTableSectionElement>
> = ({ children, className, ...props }) => {
  return (
    <thead
      className={twMerge(
        clsx('border-b border-line bg-surface-subtle text-left', className),
      )}
      {...props}
    >
      {children}
    </thead>
  );
};

export const TableHead: React.FC<
  React.ThHTMLAttributes<HTMLTableCellElement>
> = ({ children, className, ...props }) => {
  return (
    <th
      className={twMerge(
        clsx(
          'px-4 py-3 font-mono text-[11px] font-bold tracking-[0.06em] text-ink-muted uppercase',
          className,
        ),
      )}
      {...props}
    >
      {children}
    </th>
  );
};

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <tr
      className={twMerge(
        clsx(
          'border-b border-line/60 transition-colors hover:bg-surface-subtle/60',
          className,
        ),
      )}
      {...props}
    >
      {children}
    </tr>
  );
};

export const TableCell: React.FC<
  React.TdHTMLAttributes<HTMLTableCellElement>
> = ({ children, className, ...props }) => {
  return (
    <td
      className={twMerge(
        clsx('px-4 py-3.5 align-middle text-sm text-ink', className),
      )}
      {...props}
    >
      {children}
    </td>
  );
};
