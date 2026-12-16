'use client';
import React from 'react';
import { APP_CONFIG } from '@/lib/constants';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export function Footer() {
  const vt = useWorkflowMessages();
  return (
    <footer className="border-t border-border bg-muted/60 py-8 text-xs text-muted-foreground">
      <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 font-mono sm:px-6 md:flex-row">
        <div className="flex flex-col items-center gap-1 md:items-start">
          <p className="font-space text-sm font-bold text-foreground">
            {vt('m7a6672712b4e', { v0: APP_CONFIG.name })}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {vt('m7e4f0e82d50f')}
          </p>
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="text-muted-foreground">{vt('m860643e6512a')}</span>
        </div>
      </div>
    </footer>
  );
}
