'use client';

import {
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { VendorSubscription, SubscriptionPlan } from '@/types/subscription';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface SubscriptionStatusCardProps {
  subscription: VendorSubscription;
  currentPlan?: SubscriptionPlan;
}

export function SubscriptionStatusCard({
  subscription,
  currentPlan,
}: SubscriptionStatusCardProps) {
  const isNone = subscription.status === 'none';
  const isActive =
    subscription.status === 'active' && subscription.entitlementActive;
  const isPending = subscription.status === 'pending';

  return (
    <Card className="shadow-earth overflow-hidden border border-[#165B33] bg-white">
      <CardHeader className="flex flex-col justify-between gap-2 border-b-2 border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-3 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-[#165B33]" />
          <CardTitle className="font-space text-base font-bold tracking-wide text-[#112218] uppercase">
            Vendor Subscription Health
          </CardTitle>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={
              isActive
                ? 'outline'
                : isNone
                  ? 'outline'
                  : isPending
                    ? 'secondary'
                    : 'destructive'
            }
            className={`font-mono text-xs font-bold uppercase ${
              isNone
                ? 'border-[#165B33] bg-white text-[#165B33]'
                : isActive
                  ? 'border-[#15803D] bg-white text-[#15803D]'
                  : ''
            }`}
          >
            {isActive
              ? 'Active Entitlement'
              : isNone
                ? 'No Active Subscription'
                : isPending
                  ? 'Pending Verification'
                  : 'Expired / Inactive'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Main plan and dates grid */}
        <div className="grid grid-cols-1 gap-3 font-mono text-xs sm:grid-cols-3">
          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Current Plan
            </span>
            <strong className="font-space block text-sm text-[#112218]">
              {isNone
                ? 'No Plan Selected'
                : currentPlan?.name || 'Standard Plan'}
            </strong>
            <span className="text-[11px] text-[#475D50]">
              {isNone
                ? 'Allowance: Plan required to publish'
                : `Allowance: ${
                    currentPlan?.listingAllowance === 'unlimited'
                      ? 'Unlimited Lots'
                      : `${currentPlan?.listingAllowance ?? 10} Lots`
                  }`}
            </span>
          </div>

          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Entitlement Period
            </span>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#112218]">
              {isNone ? (
                <>
                  <Clock className="h-3.5 w-3.5 text-[#526A5B]" />
                  <span className="text-[#526A5B]">Not Subscribed</span>
                </>
              ) : (
                <>
                  <Calendar className="h-3.5 w-3.5 text-[#165B33]" />
                  <span>
                    Until{' '}
                    {new Date(subscription.endDate).toLocaleDateString(
                      'en-IN',
                      { dateStyle: 'medium' },
                    )}
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] text-[#526A5B]">
              {isNone
                ? 'Billing cycle: Inactive'
                : `Billing cycle: ${currentPlan?.periodDays || 30} Days`}
            </span>
          </div>

          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Publication Status
            </span>
            <div className="flex items-center gap-1.5 font-bold">
              {isActive ? (
                <span className="flex items-center gap-1 text-xs text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Authorized to Publish
                </span>
              ) : isNone ? (
                <span className="flex items-center gap-1 text-xs text-[#165B33]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Subscription Required
                </span>
              ) : isPending ? (
                <span className="flex items-center gap-1 text-xs text-[#D97706]">
                  <Clock className="h-3.5 w-3.5" />
                  Verification Pending
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-[#DC2626]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Publication Blocked
                </span>
              )}
            </div>
            <span className="text-[10px] text-[#526A5B]">
              {isActive
                ? 'Marketplace feed enabled'
                : isNone
                  ? 'Choose a plan below to publish'
                  : 'Renew plan to publish lots'}
            </span>
          </div>
        </div>

        {/* Clean Call-to-action for first-time vendors OR PRD rule note for existing */}
        {isNone ? (
          <div className="shadow-earth-sm flex flex-col items-start justify-between gap-3 rounded border border-[#165B33] bg-[#F6F9F7] p-3.5 sm:flex-row sm:items-center sm:p-4">
            <div className="space-y-0.5">
              <div className="font-space flex items-center gap-2 text-sm font-bold text-[#112218]">
                <Sparkles className="h-4 w-4 text-[#165B33]" />
                Ready to publish commodity listings?
              </div>
              <p className="font-sans text-xs text-[#475D50]">
                Subscribe to a wholesale vendor plan below to publish commodity
                lots, receive mandi bids, and coordinate transport logistics.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="shrink-0 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
            >
              <a href="#available-plans">
                View Plans Below <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        ) : (
          /* PRD Rule Note */
          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F6F9F7] p-3 font-mono text-xs text-[#475D50]">
            <div className="flex items-center gap-1.5 font-bold text-[#104426]">
              <ShieldCheck className="h-4 w-4 text-[#165B33]" />
              PRD Specification Guarantee (§4.5):
            </div>
            <p className="text-[11px] leading-relaxed">
              Existing active listings remain purchasable in the buyer catalogue
              and accepted consignments remain accessible for transport tracking
              even when a vendor subscription expires. Only publication of new
              lots is restricted.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
