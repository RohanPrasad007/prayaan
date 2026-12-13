'use client';

import Link from 'next/link';
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { VendorSubscription } from '@/types/subscription';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface SubscriptionStatusBannerProps {
  subscription: VendorSubscription;
}

export function SubscriptionStatusBanner({
  subscription,
}: SubscriptionStatusBannerProps) {
  const isActive =
    subscription.entitlementActive && subscription.status === 'active';
  const isFirstTime = subscription.status === 'none';

  if (isActive) {
    return (
      <div className="shadow-earth-sm flex flex-col justify-between gap-3 rounded-lg border border-[#15803D] bg-[#F4F9F4] p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="mt-0.5 shrink-0 rounded border border-[#15803D] bg-white p-2 text-[#15803D] sm:mt-0">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-space text-sm font-bold text-[#112218]">
                Listing Publication Entitlement Active
              </span>
              <Badge
                variant="outline"
                className="border-[#15803D] bg-white font-mono text-[10px] text-[#15803D]"
              >
                Entitlement Active
              </Badge>
            </div>
            <p className="font-sans text-xs text-[#475D50]">
              Your vendor account is authorized to publish and manage wholesale
              commodity listings.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 border-[#D7E4DC] font-mono text-xs font-bold"
          >
            <Link href="/subscription">
              <CreditCard className="mr-1 h-3.5 w-3.5" />
              Manage Plan
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (isFirstTime) {
    return (
      <div className="shadow-earth-sm flex flex-col justify-between gap-3 rounded-lg border border-[#165B33] bg-[#F6F9F7] p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="mt-0.5 shrink-0 rounded border border-[#165B33] bg-white p-2 text-[#165B33] sm:mt-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-space text-sm font-bold text-[#112218]">
                Start Selling — Choose a Vendor Subscription
              </span>
              <Badge
                variant="outline"
                className="border-[#165B33] bg-white font-mono text-[10px] font-bold text-[#165B33]"
              >
                No Active Plan
              </Badge>
            </div>
            <p className="font-sans text-xs text-[#475D50]">
              Choose a wholesale subscription plan to publish commodity lots,
              manage live mandi inventory, and lock trade deals.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <Button
            asChild
            size="sm"
            className="h-8 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
          >
            <Link href="/subscription">
              Subscribe Now <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Alert variant="warning" className="border border-[#D97706] bg-[#FFFBEB]">
      <AlertTriangle className="h-5 w-5 text-[#D97706]" />
      <div className="flex flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <AlertTitle className="font-mono text-xs font-bold text-[#B45309] uppercase">
              Listing Publication Restricted — Subscription Inactive
            </AlertTitle>
            <Badge variant="destructive" className="font-mono text-[10px]">
              Entitlement Inactive
            </Badge>
          </div>
          <AlertDescription className="text-xs text-[#475D50]">
            New listing creation is blocked until subscription renewal. Existing
            active listings remain available for buyer discovery and purchase
            per PRD rules.
          </AlertDescription>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 border-[#D97706] bg-white font-mono text-xs font-bold"
          >
            <Link href="/subscription">
              View Plans <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </Alert>
  );
}
