'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { TradeChatMessenger } from '@/features/negotiations/components/TradeChatMessenger';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function NegotiationsPage() {
  const vt = useWorkflowMessages();

  return (
    <div className="container mx-auto max-w-7xl space-y-2 px-2 py-2 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        <nav
          aria-label={vt('m2bd873d6c734')}
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link
            href="/dashboard"
            className="transition-colors hover:text-[#104426]"
          >
            {vt('m67b696468610')}
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">
            {vt('m8e280a33ab52')}
          </span>
        </nav>
        <Button asChild variant="outline" size="sm">
          <Link href="/rfqs">{vt('m5559297488bd')}</Link>
        </Button>
      </div>

      {/* Dedicated B2B Deal Messenger */}
      <Suspense
        fallback={
          <div className="flex h-[620px] items-center justify-center rounded-xl border border-[#165B33] bg-white p-16 font-mono text-xs text-[#526A5B]">
            {vt('m7558c9b189a1')}
          </div>
        }
      >
        <TradeChatMessenger />
      </Suspense>
    </div>
  );
}
