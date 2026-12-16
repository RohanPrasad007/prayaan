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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface SubscriptionStatusBannerProps {
  subscription: VendorSubscription;
}

export function SubscriptionStatusBanner({
  subscription,
}: SubscriptionStatusBannerProps) {
  const vt = useWorkflowMessages();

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
                {vt('m21db6ae64152')}
              </span>
              <Badge
                variant="outline"
                className="border-[#15803D] bg-white font-mono text-[10px] text-[#15803D]"
              >
                {vt('mb2548b64a504')}
              </Badge>
            </div>
            <p className="font-sans text-xs text-[#475D50]">
              {vt('m6e027b4785a9')}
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
              {vt('m6e1301fea21f')}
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
                {vt('m3d4eb6b0e8a2')}
              </span>
              <Badge
                variant="outline"
                className="border-[#165B33] bg-white font-mono text-[10px] font-bold text-[#165B33]"
              >
                {vt('m09cbee697700')}
              </Badge>
            </div>
            <p className="font-sans text-xs text-[#475D50]">
              {vt('mc593c210a338')}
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
              {vt('m0cc60490a82f')}{' '}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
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
              {vt('mdd68bd6d854d')}
            </AlertTitle>
            <Badge variant="destructive" className="font-mono text-[10px]">
              {vt('mb97a2982e162')}
            </Badge>
          </div>
          <AlertDescription className="text-xs text-[#475D50]">
            {vt('mc7f4e1eb5daa')}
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
              {vt('ma865d424b461')} <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </Alert>
  );
}
