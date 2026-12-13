'use client';

import React from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  MapPin,
  AlertCircle,
  FileCheck,
  Truck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export type TrustBadgeType =
  | 'eway_bill'
  | 'weighbridge'
  | 'gps_live'
  | 'pack_verified'
  | 'pending_dimensions'
  | 'escrow_active'
  | 'gstn_verified';

interface TrustBadgeProps {
  type: TrustBadgeType;
  label: string;
  className?: string;
}

export function TrustBadge({ type, label, className = '' }: TrustBadgeProps) {
  switch (type) {
    case 'eway_bill':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D] ${className}`}
        >
          <FileCheck className="h-3 w-3 text-[#15803D]" />
          <span>{label}</span>
        </span>
      );

    case 'weighbridge':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D] ${className}`}
        >
          <CheckCircle2 className="h-3 w-3 text-[#15803D]" />
          <span>{label}</span>
        </span>
      );

    case 'gps_live':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#FCD34D] bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B45309] ${className}`}
        >
          <MapPin className="h-3 w-3 animate-pulse text-[#D97706]" />
          <span>{label}</span>
        </span>
      );

    case 'pack_verified':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D] ${className}`}
        >
          <ShieldCheck className="h-3 w-3 text-[#15803D]" />
          <span>{label}</span>
        </span>
      );

    case 'pending_dimensions':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#FCD34D] bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B45309] ${className}`}
        >
          <Clock className="h-3 w-3 text-[#D97706]" />
          <span>{label}</span>
        </span>
      );

    case 'escrow_active':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-primary/25 bg-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-primary ${className}`}
        >
          <ShieldCheck className="h-3 w-3 text-primary" />
          <span>{label}</span>
        </span>
      );

    case 'gstn_verified':
    default:
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D] ${className}`}
        >
          <ShieldCheck className="h-3 w-3 text-[#15803D]" />
          <span>{label}</span>
        </span>
      );
  }
}
