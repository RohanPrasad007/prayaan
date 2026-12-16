'use client';
import React from 'react';
import { Badge } from './Badge';
import {
  StatusDescriptor,
  UNKNOWN_STATUS_DESCRIPTOR,
} from '../../models/statuses';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export interface StatusBadgeProps {
  status?: string | null;
  descriptor?: StatusDescriptor;
  resolver?: (status?: string | null) => StatusDescriptor;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  descriptor,
  resolver,
  className,
}) => {
  const workflowText = useWorkflowPresentation();

  // Resolve metadata safely: either passed directly, via resolver, or fallback
  const meta: StatusDescriptor =
    descriptor ?? (resolver ? resolver(status) : UNKNOWN_STATUS_DESCRIPTOR);

  return (
    <Badge
      variant={meta.variant}
      className={className}
      title={workflowText(meta.description || meta.label)}
    >
      {workflowText(meta.badgeText)}
    </Badge>
  );
};
