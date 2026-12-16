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
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface SubscriptionStatusCardProps {
  subscription: VendorSubscription;
  currentPlan?: SubscriptionPlan;
}

export function SubscriptionStatusCard({
  subscription,
  currentPlan,
}: SubscriptionStatusCardProps) {
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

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
            {vt('m9a18ee68a280')}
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
              ? vt('me2d4c814744e')
              : isNone
                ? vt('mefbcd7cf0aac')
                : isPending
                  ? vt('m77e07795f9c2')
                  : vt('maca8d1a91fbf')}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Main plan and dates grid */}
        <div className="grid grid-cols-1 gap-3 font-mono text-xs sm:grid-cols-3">
          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {vt('m5d85632008c5')}
            </span>
            <strong className="font-space block text-sm text-[#112218]">
              {isNone
                ? vt('maedb30b7634f')
                : currentPlan?.name || vt('m657c0d66c067')}
            </strong>
            <span className="text-[11px] text-[#475D50]">
              {isNone
                ? vt('m26b6df5cbc70')
                : vt('m84dde9f22f42', {
                    v0:
                      currentPlan?.listingAllowance === 'unlimited'
                        ? vt('mfeb21b198b30')
                        : vt('m6a7031ef354e', {
                            v0: currentPlan?.listingAllowance ?? 10,
                          }),
                  })}
            </span>
          </div>

          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {vt('m6d1f1f014d53')}
            </span>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#112218]">
              {isNone ? (
                <>
                  <Clock className="h-3.5 w-3.5 text-[#526A5B]" />
                  <span className="text-[#526A5B]">{vt('med2d797a7013')}</span>
                </>
              ) : (
                <>
                  <Calendar className="h-3.5 w-3.5 text-[#165B33]" />
                  <span>
                    {vt('m7caf856e8015')}{' '}
                    {new Date(subscription.endDate).toLocaleDateString(
                      workflowLocale,
                      { dateStyle: 'medium' },
                    )}
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] text-[#526A5B]">
              {isNone
                ? vt('m352618b4c9d2')
                : vt('mc8eeeb3a0c5d', { v0: currentPlan?.periodDays || 30 })}
            </span>
          </div>

          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              {vt('m870d4a372402')}
            </span>
            <div className="flex items-center gap-1.5 font-bold">
              {isActive ? (
                <span className="flex items-center gap-1 text-xs text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {vt('m834b18b35223')}
                </span>
              ) : isNone ? (
                <span className="flex items-center gap-1 text-xs text-[#165B33]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {vt('m505c21bdae45')}
                </span>
              ) : isPending ? (
                <span className="flex items-center gap-1 text-xs text-[#D97706]">
                  <Clock className="h-3.5 w-3.5" />
                  {vt('m2c798835e16f')}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-[#DC2626]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {vt('m673384ef16d3')}
                </span>
              )}
            </div>
            <span className="text-[10px] text-[#526A5B]">
              {isActive
                ? vt('mdfa13f681eab')
                : isNone
                  ? vt('mf8d9f5f192cc')
                  : vt('m85f4d2c25296')}
            </span>
          </div>
        </div>

        {/* Clean Call-to-action for first-time vendors OR PRD rule note for existing */}
        {isNone ? (
          <div className="shadow-earth-sm flex flex-col items-start justify-between gap-3 rounded border border-[#165B33] bg-[#F6F9F7] p-3.5 sm:flex-row sm:items-center sm:p-4">
            <div className="space-y-0.5">
              <div className="font-space flex items-center gap-2 text-sm font-bold text-[#112218]">
                <Sparkles className="h-4 w-4 text-[#165B33]" />
                {vt('m0ae39ecff809')}
              </div>
              <p className="font-sans text-xs text-[#475D50]">
                {vt('m708d32a93f0a')}
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="shrink-0 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
            >
              <a href="#available-plans">
                {vt('m0c6a7ae50e48')}{' '}
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        ) : (
          /* PRD Rule Note */
          <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F6F9F7] p-3 font-mono text-xs text-[#475D50]">
            <div className="flex items-center gap-1.5 font-bold text-[#104426]">
              <ShieldCheck className="h-4 w-4 text-[#165B33]" />
              {vt('m8082df7b09bf')}
            </div>
            <p className="text-[11px] leading-relaxed">{vt('m4946965a27fb')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
