'use client';

import { Check } from 'lucide-react';
import { SubscriptionPlan, VendorSubscription } from '@/types/subscription';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SubscriptionCheckoutDialog } from './subscription-checkout-dialog';

interface PlanCardProps {
  plan: SubscriptionPlan;
  businessId: string;
  currentSubscription?: VendorSubscription;
  onPaymentComplete: () => void;
}

export function PlanCard({
  plan,
  businessId,
  currentSubscription,
  onPaymentComplete,
}: PlanCardProps) {
  const isCurrentPlan =
    currentSubscription?.status !== 'none' &&
    currentSubscription?.planId === plan.id;

  return (
    <Card
      className={`flex flex-col justify-between overflow-hidden border bg-white transition-all ${
        isCurrentPlan
          ? 'shadow-earth border-[#165B33]'
          : 'shadow-earth-sm border-[#D7E4DC] hover:border-[#165B33]'
      }`}
    >
      <CardHeader className="space-y-2 border-b border-[#D7E4DC] bg-[#F0F5F2] p-5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant={isCurrentPlan ? 'default' : 'outline'}
            className="font-mono text-[10px] font-bold uppercase"
          >
            {isCurrentPlan ? 'Active Plan' : 'Available Tier'}
          </Badge>
        </div>

        <div>
          <CardTitle className="font-space text-lg font-bold text-[#112218]">
            {plan.name}
          </CardTitle>
          <p className="min-h-[36px] pt-1 font-sans text-xs text-[#475D50]">
            {plan.description}
          </p>
        </div>

        <div className="flex items-baseline gap-1.5 border-t border-[#D7E4DC] pt-2">
          <span className="font-space num-tabular text-3xl font-bold text-[#112218]">
            ₹{plan.price.toLocaleString()}
          </span>
          <span className="font-mono text-xs text-[#475D50]">
            / {plan.periodDays} Days
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 p-5 font-mono text-xs">
        <span className="block text-[10px] font-bold text-[#526A5B] uppercase">
          Plan Entitlements:
        </span>

        <ul className="space-y-2 text-[#475D50]">
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
            <span>
              <strong>
                {plan.listingAllowance === 'unlimited'
                  ? 'Unlimited Listings'
                  : `Up to ${plan.listingAllowance} Listings`}
              </strong>{' '}
              active in wholesale marketplace
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
            <span>
              Daily manual asking-price edit allowance (2 IST updates)
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
            <span>Consignment freight pooling for eligible shipments</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
            <span>
              Commercial counteroffers &amp; RFQ quotation participation
            </span>
          </li>
        </ul>
      </CardContent>

      <CardFooter className="p-5 pt-0">
        <SubscriptionCheckoutDialog
          plan={plan}
          businessId={businessId}
          currentSubscription={currentSubscription}
          onPaymentComplete={onPaymentComplete}
        />
      </CardFooter>
    </Card>
  );
}
