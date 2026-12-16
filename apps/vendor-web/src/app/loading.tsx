'use client';
import React from 'react';
import { BRAND_CONFIG } from '@/config/brand';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function Loading() {
  const vt = useWorkflowMessages();

  return (
    <div className="container mx-auto flex flex-col items-center justify-center space-y-4 px-4 py-20">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <p className="text-sm font-medium text-muted-foreground">
        {vt('mdc380888c4e2')} {BRAND_CONFIG.name}...
      </p>
    </div>
  );
}
