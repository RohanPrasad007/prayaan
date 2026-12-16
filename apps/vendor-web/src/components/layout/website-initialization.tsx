'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BRAND_CONFIG } from '@/config/brand';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export function WebsiteInitialization() {
  const vt = useWorkflowMessages();

  const { status, refreshSession } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    // 3.5s timeout safeguard against indefinite loading
    const timer = setTimeout(() => {
      if (status === 'loading') {
        setTimedOut(true);
      }
    }, 3500);

    return () => clearTimeout(timer);
  }, [status]);

  if (status !== 'loading') {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-xs space-y-4 text-center">
        <div className="font-space shadow-stamp-sm mx-auto flex h-12 w-12 animate-pulse items-center justify-center rounded-xl border border-primary/80 bg-primary text-2xl font-bold text-white">
          {BRAND_CONFIG.name.charAt(0)}
        </div>

        <div>
          <h3 className="font-space text-lg font-bold tracking-tight text-foreground">
            {BRAND_CONFIG.name}
          </h3>
          <p className="font-mono text-xs text-muted-foreground">
            {vt('m9e0e75fd29cd')}
          </p>
        </div>

        {!timedOut ? (
          <div className="h-2 w-full overflow-hidden rounded-full border border-border bg-muted">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-primary"></div>
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] p-3 text-left font-mono text-xs text-[#92400E]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#D97706]" />
              <span>{vt('m4a01876b5d70')}</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTimedOut(false);
                refreshSession();
              }}
              className="w-full font-bold"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              {vt('m6bce22937a45')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
