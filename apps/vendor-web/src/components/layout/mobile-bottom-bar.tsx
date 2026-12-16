'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, PackageSearch, Truck, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

const BOTTOM_TABS = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/catalogue', label: 'Catalogue', icon: PackageSearch },
  { href: '/orders', label: 'Orders', icon: Truck },
  { href: '/profile', label: 'Profile', icon: User },
];

export function MobileBottomBar() {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const pathname = usePathname();

  // Hide on public home screen or authentication screens
  if (
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/onboarding')
  ) {
    return null;
  }

  return (
    <nav
      aria-label={vt('mccea17308ebf')}
      className="shadow-earth fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border bg-card/95 px-3 py-1.5 backdrop-blur-md md:hidden"
    >
      {BOTTOM_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive =
          pathname === tab.href ||
          (tab.href !== '/' && pathname.startsWith(tab.href));

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'flex flex-col items-center justify-center rounded-lg px-3 py-1.5 font-sans text-[11px] transition-colors',
              isActive
                ? 'bg-accent/60 font-semibold text-primary'
                : 'text-muted-foreground hover:text-primary',
            )}
          >
            <Icon
              className={cn(
                'mb-0.5 h-5 w-5',
                isActive
                  ? 'stroke-[2.25] text-primary'
                  : 'stroke-[1.8] text-muted-foreground',
              )}
            />
            <span>{workflowText(tab.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
