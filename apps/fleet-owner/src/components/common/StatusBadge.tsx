import React from 'react';
import { Badge } from './Badge';
import {
  StatusDescriptor,
  UNKNOWN_STATUS_DESCRIPTOR,
} from '../../models/statuses';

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
  // Resolve metadata safely: either passed directly, via resolver, or fallback
  const meta: StatusDescriptor =
    descriptor ?? (resolver ? resolver(status) : UNKNOWN_STATUS_DESCRIPTOR);

  return (
    <Badge
      variant={meta.variant}
      className={className}
      title={meta.description || meta.label}
    >
      {meta.badgeText}
    </Badge>
  );
};
