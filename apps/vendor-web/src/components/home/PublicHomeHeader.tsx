'use client';

import React from 'react';
import Link from 'next/link';
import { Search, Building2, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { BRAND_CONFIG } from '@/config/brand';
import { VendorLanguageControls } from '@/app/language-provider';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface PublicHomeHeaderProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onSearchSubmit: () => void;
}

export function PublicHomeHeader({
  searchQuery,
  setSearchQuery,
  onSearchSubmit,
}: PublicHomeHeaderProps) {
  const vt = useWorkflowMessages();

  const { user, status } = useAuth();
  const isAuthenticated = status === 'authenticated' || Boolean(user);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#104426] bg-[#165B33] text-white shadow-sm">
      <div className="container mx-auto flex flex-col items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 xl:flex-row">
        {/* ========================================================================= */}
        {/* Left: Brand Mark, Name & One-Line Description */}
        {/* ========================================================================= */}
        <div className="flex shrink-0 items-center gap-3 self-start xl:self-auto">
          <Link href="/" className="group flex items-center gap-3">
            {/* Brand mark: Square icon in crisp translucent white with forest green accent */}
            <div className="font-space flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-2xl font-bold text-white shadow-xs transition-transform group-hover:scale-105">
              {BRAND_CONFIG.name.charAt(0)}
            </div>

            <div className="flex flex-col">
              {/* Name in bold white */}
              <span className="font-space text-2xl leading-tight font-bold tracking-tight text-white">
                {BRAND_CONFIG.name}
              </span>
              {/* One-line description beneath name */}
              <span className="hidden font-sans text-[11px] font-medium text-white/75 sm:inline">
                {vt('m09836cda5dee')}
              </span>
            </div>
          </Link>
        </div>

        {/* ========================================================================= */}
        {/* Center: Search Bar */}
        {/* ========================================================================= */}
        <div className="w-full flex-1 md:max-w-2xl lg:max-w-3xl">
          <form
            onSubmit={handleSubmit}
            className="flex w-full items-center overflow-hidden rounded-lg border border-white/20 bg-white shadow-xs transition-all focus-within:border-[#86EFAC] focus-within:ring-2 focus-within:ring-[#16A34A]/30"
          >
            {/* Middle segment: Text input */}
            <input
              type="text"
              aria-label={vt('m9fc26ed212ba')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={vt('m8d8e75b6a2ea')}
              className="w-full bg-transparent px-3.5 py-2.5 font-sans text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />

            {/* Right segment: Action button labeled "Search" in solid Agri-Green */}
            <button
              type="submit"
              className="font-space flex shrink-0 cursor-pointer items-center gap-1.5 bg-[#16A34A] px-5 py-2.5 text-xs font-bold tracking-wide text-white transition-colors hover:bg-[#15803D] sm:px-6"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{vt('m49c266baaaa7')}</span>
            </button>
          </form>
        </div>

        {/* ========================================================================= */}
        {/* Right: Auth & Vendor CTA */}
        {/* ========================================================================= */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 self-end xl:self-auto">
          <VendorLanguageControls />
          {/* Sign In / Dashboard */}
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="font-space flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white"
            >
              <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
              <LayoutDashboard className="h-3.5 w-3.5 text-[#86EFAC]" />
              <span>{vt('m73aefc65d247')}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="font-space rounded-lg px-3 py-2 text-xs font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white"
            >
              {vt('m06f4f263c789')}
            </Link>
          )}

          {/* Sell Button */}
          <Button
            asChild
            className="font-space h-9 rounded-lg bg-white px-4 text-xs font-bold text-[#165B33] shadow-xs hover:bg-[#DCFCE7]"
          >
            <Link href={isAuthenticated ? '/dashboard?tab=seller' : '/login'}>
              {vt('m31b52043162f')} {BRAND_CONFIG.name}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
