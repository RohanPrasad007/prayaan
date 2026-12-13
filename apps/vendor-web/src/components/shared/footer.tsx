import React from 'react';
import { APP_CONFIG } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/60 py-8 text-xs text-muted-foreground">
      <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 font-mono sm:px-6 md:flex-row">
        <div className="flex flex-col items-center gap-1 md:items-start">
          <p className="font-space text-sm font-bold text-foreground">
            {APP_CONFIG.fullName}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {APP_CONFIG.tagline}
          </p>
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="text-muted-foreground">
            {APP_CONFIG.simulatedPaymentDisclaimer}
          </span>
        </div>
      </div>
    </footer>
  );
}
