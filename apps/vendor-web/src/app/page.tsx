'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PublicHomeHeader } from '@/components/home/PublicHomeHeader';
import { useAuth } from '@/features/auth/auth-context';

export default function HomePage() {
  const router = useRouter();
  const { status } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  const openCatalogue = () => {
    const query = searchQuery.trim();
    const cataloguePath = query
      ? `/catalogue?search=${encodeURIComponent(query)}`
      : '/catalogue';
    router.push(
      status === 'authenticated'
        ? cataloguePath
        : `/login?redirect=${encodeURIComponent(cataloguePath)}`,
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHomeHeader
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onSearchSubmit={openCatalogue}
      />
      <main className="container mx-auto px-4 py-14 sm:px-6 sm:py-20">
        <div className="shadow-earth mx-auto max-w-3xl rounded-2xl border border-border bg-card p-8 sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-3 py-1 font-mono text-xs font-semibold text-[#15803D]">
            Verified B2B Agri-Trade &amp; Pooled Logistics
          </span>
          <h1 className="font-space mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Find current wholesale listings
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            Search the connected catalogue for goods offered by sellers. Sign in
            to view listing details, negotiate wholesale quotes, and start an
            order.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openCatalogue}
              className="font-space cursor-pointer rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#104426]"
            >
              Browse catalogue
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
