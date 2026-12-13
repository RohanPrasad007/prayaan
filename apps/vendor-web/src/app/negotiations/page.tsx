'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { TradeChatMessenger } from '@/features/negotiations/components/TradeChatMessenger';

export default function NegotiationsPage() {
  return (
    <div className="container mx-auto max-w-7xl space-y-2 px-2 py-2 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link
            href="/dashboard"
            className="transition-colors hover:text-[#104426]"
          >
            Dashboard
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">Trade Chat</span>
        </nav>
        <Button asChild variant="outline" size="sm">
          <Link href="/rfqs">Browse RFQs</Link>
        </Button>
      </div>

      {/* Dedicated B2B Deal Messenger */}
      <Suspense
        fallback={
          <div className="flex h-[620px] items-center justify-center rounded-xl border border-[#165B33] bg-white p-16 font-mono text-xs text-[#526A5B]">
            Loading Trade Chat &amp; Deal Messenger...
          </div>
        }
      >
        <TradeChatMessenger />
      </Suspense>
    </div>
  );
}
