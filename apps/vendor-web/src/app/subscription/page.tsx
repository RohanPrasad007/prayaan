'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { CreditCard } from 'lucide-react';
import { SubscriptionPlan, VendorSubscription } from '@/types/subscription';
import { subscriptionService, paymentService } from '@/services';
import { APP_CONFIG } from '@/lib/constants';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@vt/ui/components/skeleton';
import { SubscriptionStatusCard } from '@/features/subscription/components/subscription-status-card';
import { PlanCard } from '@/features/subscription/components/plan-card';
import { SubscriptionPaymentHistory } from '@/features/subscription/components/subscription-payment-history';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { isValidUuid } from '@/lib/api-client';
import { vendorQueryKeys } from '@/features/query/keys';

export default function SubscriptionPage() {
  const { activeBusinessId } = useWorkspace();
  const { user, status } = useAuth();
  const effectiveBizId =
    (activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : '') ||
    (user?.business?.id && isValidUuid(user.business.id)
      ? user.business.id
      : '');

  const queryClient = useQueryClient();
  const subscriptionKey = vendorQueryKeys.subscription(
    user?.id ?? '',
    effectiveBizId,
  );
  const subscriptionQuery = useQuery({
    queryKey: subscriptionKey,
    queryFn: async () => {
      const [plans, subscription] = await Promise.all([
        subscriptionService.getPlans(),
        subscriptionService.getCurrentSubscription(effectiveBizId),
      ]);
      return { plans, subscription };
    },
    enabled: status === 'authenticated' && Boolean(effectiveBizId),
    refetchOnMount: 'always',
  });
  const plans: SubscriptionPlan[] = subscriptionQuery.data?.plans ?? [];
  const subscription: VendorSubscription | null =
    subscriptionQuery.data?.subscription ?? null;
  const paymentsQuery = useQuery({
    queryKey: vendorQueryKeys.subscriptionPayments(
      user?.id ?? '',
      effectiveBizId,
    ),
    queryFn: () => paymentService.getSubscriptionPayments(effectiveBizId),
    enabled: status === 'authenticated' && Boolean(effectiveBizId),
    refetchOnMount: 'always',
  });
  const loading = subscriptionQuery.isPending && subscriptionQuery.isFetching;
  const loadSubscriptionData = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: subscriptionKey }),
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.listingSubscription(
          user?.id ?? '',
          effectiveBizId,
        ),
      }),
    ]);

  const currentPlan = plans.find((p) => p.id === subscription?.planId);

  return (
    <div className="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <div className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">Subscription</span>
        </nav>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-space flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
              <CreditCard className="h-7 w-7 text-[#165B33]" />
              Vendor Subscription &amp; Entitlements
            </h1>
            <p className="mt-1 font-sans text-sm text-[#475D50]">
              Select listing publication tiers, manage subscription payments,
              and maintain marketplace entitlements.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant="demo"
              className="px-2.5 py-1 font-mono text-xs font-bold"
            >
              {APP_CONFIG.simulatedPaymentDisclaimer}
            </Badge>
          </div>
        </div>
      </div>

      {status === 'authenticated' && !effectiveBizId ? (
        <p role="alert" className="text-sm text-[#DC2626]">
          Select an active business to view its subscription.
        </p>
      ) : loading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      ) : subscriptionQuery.isError ? (
        <div
          role="alert"
          className="space-y-3 rounded border border-[#DC2626] bg-white p-5"
        >
          <p className="text-sm text-[#DC2626]">
            Could not load subscription details. Please try again.
          </p>
          <Button
            type="button"
            onClick={() => void subscriptionQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Subscription Status Card */}
          {subscription && (
            <SubscriptionStatusCard
              subscription={subscription}
              currentPlan={currentPlan}
            />
          )}

          {/* Available Plans Grid */}
          <div id="available-plans" className="space-y-4">
            <div>
              <h2 className="font-space text-xl font-bold text-[#112218]">
                Available Demo Plan
              </h2>
              <p className="font-sans text-xs text-[#475D50]">
                Transparent terms designed for APMC mandi suppliers and
                agricultural producer organizations.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {plans.map((plan) => (
                <PlanCard
                  key={`${effectiveBizId}:${plan.id}`}
                  businessId={effectiveBizId}
                  plan={plan}
                  currentSubscription={subscription || undefined}
                  onPaymentComplete={loadSubscriptionData}
                />
              ))}
            </div>
          </div>

          {/* Distinct Subscription Payment Transaction History */}
          <div className="border-t-2 border-[#D7E4DC] pt-4">
            {paymentsQuery.isPending && paymentsQuery.isFetching ? (
              <Skeleton className="h-28 w-full" />
            ) : paymentsQuery.isError ? (
              <div
                role="alert"
                className="space-y-3 rounded border border-[#D7E4DC] bg-white p-5"
              >
                <p className="text-sm text-[#475D50]">
                  {(paymentsQuery.error as { status?: number }).status === 403
                    ? 'Payment history is available to business owners.'
                    : 'Could not load payment history. Please try again.'}
                </p>
                {(paymentsQuery.error as { status?: number }).status !==
                  403 && (
                  <Button
                    type="button"
                    onClick={() => void paymentsQuery.refetch()}
                  >
                    Retry payment history
                  </Button>
                )}
              </div>
            ) : (
              <SubscriptionPaymentHistory payments={paymentsQuery.data ?? []} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
