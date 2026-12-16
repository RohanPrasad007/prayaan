'use client';
import { BRAND_CONFIG } from '@/config/brand';
import React from 'react';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

export function PrayaanLeafLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="10" fill="#16A34A" />
      <path
        d="M11 24C11 16.5 16.5 11 25 11C25 19.5 19.5 25 11 25V24Z"
        fill="#FFFFFF"
      />
      <path
        d="M11.5 24.5C15 20.5 18.5 17 24 12"
        stroke="#165B33"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export interface PrayaanPageBannerProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  action?: React.ReactNode;
}

export function PrayaanPageBanner({
  title,
  subtitle,
  eyebrow = `${BRAND_CONFIG.name} Fleet Operations`,
  action,
}: PrayaanPageBannerProps) {
  const workflowText = useWorkflowPresentation();

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#104426]/20 bg-gradient-to-r from-[#165B33] via-[#1A6B3C] to-[#1E7A45] px-6 py-5 text-white shadow-[0_4px_16px_-4px_rgba(22,91,51,0.28)]">
      {/* Subtle illustrated highway & agri horizon motif */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 h-full w-64 opacity-15"
        viewBox="0 0 260 120"
        fill="none"
      >
        <circle cx="215" cy="28" r="36" fill="#FFFFFF" />
        <path d="M0 120 C60 72, 140 65, 260 92 L260 120 Z" fill="#FFFFFF" />
        <path d="M40 120 C115 88, 185 84, 260 105 L260 120 Z" fill="#A7F3D0" />
      </svg>

      <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#BBF7D0] uppercase">
            {workflowText(eyebrow)}
          </div>
          <h1 className="m-0 font-archivo text-[24px] leading-tight font-extrabold tracking-tight text-white sm:text-[26px]">
            {title}
          </h1>
          <p className="m-0 font-archivo text-[13.5px] font-medium text-[#DCFCE7]">
            {subtitle}
          </p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
