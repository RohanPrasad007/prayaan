'use client';
import * as React from 'react';
import { LucideIcon, PackageOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon: Icon = PackageOpen,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  const workflowText = useWorkflowPresentation();

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 p-8 text-center',
        className,
      )}
      {...props}
    >
      <div className="shadow-stamp-sm mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-accent text-primary">
        <Icon className="h-6 w-6 stroke-[2]" />
      </div>
      <h3 className="font-space mb-1 text-base font-bold text-foreground">
        {workflowText(title)}
      </h3>
      <p className="mb-4 max-w-sm font-sans text-sm leading-relaxed text-muted-foreground">
        {workflowText(description)}
      </p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
