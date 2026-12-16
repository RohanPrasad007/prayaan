'use client';

import React, { useState } from 'react';
import { CreditCard, CheckCircle2 } from 'lucide-react';
import { SubscriptionPlan, VendorSubscription } from '@/types/subscription';
import { PaymentMethodType, SubscriptionPaymentRecord } from '@/types/payment';
import { paymentService } from '@/services';
import { APP_CONFIG, PAYMENT_METHODS } from '@/lib/constants';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface SubscriptionCheckoutDialogProps {
  plan: SubscriptionPlan;
  businessId: string;
  currentSubscription?: VendorSubscription;
  onPaymentComplete: () => void;
  trigger?: React.ReactNode;
}

export function SubscriptionCheckoutDialog({
  plan,
  businessId,
  currentSubscription,
  onPaymentComplete,
  trigger,
}: SubscriptionCheckoutDialogProps) {
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethodType>('upi');
  const [simulating, setSimulating] = useState(false);
  const [lastPayment, setLastPayment] =
    useState<SubscriptionPaymentRecord | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const handleSimulatePayment = async () => {
    try {
      setSimulating(true);
      setPaymentError(null);
      const record = await paymentService.simulateSubscriptionPayment(
        plan.id,
        method,
        businessId,
      );
      setLastPayment(record);
      onPaymentComplete();
    } catch (err: any) {
      setPaymentError(
        err?.message || 'Could not complete demo checkout. Please try again.',
      );
    } finally {
      setSimulating(false);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setLastPayment(null);
    setPaymentError(null);
  };

  const isCurrentActivePlan =
    currentSubscription?.planId === plan.id &&
    currentSubscription?.entitlementActive &&
    currentSubscription?.status === 'active';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ||
          (isCurrentActivePlan ? (
            <Button
              disabled
              className="w-full cursor-not-allowed border border-gray-300 bg-gray-100 text-xs font-bold text-gray-500 opacity-80 sm:text-sm"
              variant="outline"
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4 text-[#15803D]" />
              {vt('m2f1c37960d9e')}
            </Button>
          ) : (
            <Button className="shadow-stamp w-full bg-[#165B33] text-xs font-bold text-white hover:bg-[#104426] sm:text-sm">
              {vt('m2a78025de6aa')} {plan.name}
            </Button>
          ))}
      </DialogTrigger>

      <DialogContent className="max-w-md border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center justify-between text-lg font-bold text-[#112218]">
            <span className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#165B33]" />
              {vt('m4e0dbba4b236')}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Mandatory Demo Disclaimer Banner */}
        <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5 text-center font-mono text-[11px] font-bold tracking-wider text-[#104426] uppercase">
          {APP_CONFIG.simulatedPaymentDisclaimer}
        </div>

        {lastPayment ? (
          <div className="space-y-4 py-2">
            <p role="status" className="text-sm font-semibold text-[#15803D]">
              {vt('mdec3ded3eb94')}
            </p>
            {/* Receipt Summary */}
            <div className="space-y-1 rounded border border-[#D7E4DC] bg-white p-3 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-[#526A5B]">{vt('mc6c28dbbbd62')}</span>
                <strong className="text-[#112218]">{plan.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">{vt('mcdf456324d79')}</span>
                <strong className="text-[#104426]">
                  ₹{lastPayment.amount.toLocaleString(workflowLocale)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">{vt('m44dc4af8bac1')}</span>
                <span className="text-[#112218]">
                  {lastPayment.transactionReference}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">{vt('m8fd45696715f')}</span>
                <span className="text-[#112218] uppercase">
                  {lastPayment.method}
                </span>
              </div>
            </div>

            <Button
              onClick={handleClose}
              className="shadow-stamp w-full font-bold"
            >
              {vt('m11a6767d5674')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            {/* Selected Plan Details */}
            <div className="space-y-1 rounded border border-[#D7E4DC] bg-white p-3 font-mono text-xs">
              <div className="flex items-baseline justify-between">
                <strong className="font-space text-sm text-[#112218]">
                  {plan.name}
                </strong>
                <span className="num-tabular text-base font-bold text-[#104426]">
                  ₹{plan.price.toLocaleString(workflowLocale)}
                </span>
              </div>
              <p className="pt-0.5 font-sans text-[11px] text-[#475D50]">
                {plan.description}
              </p>
              <div className="flex justify-between border-t border-[#D7E4DC] pt-1 text-[10px] text-[#526A5B]">
                <span>
                  {vt('m568126fc8663')} {plan.periodDays} {vt('me08c0aa8f558')}
                </span>
                <span>
                  {vt('m9f9b338d074a')}{' '}
                  {plan.listingAllowance === 'unlimited'
                    ? vt('mfeb21b198b30')
                    : vt('m6a7031ef354e', { v0: plan.listingAllowance })}
                </span>
              </div>
            </div>

            {/* Payment Method Selection */}
            <div className="space-y-1.5">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                {vt('mba5d57c7c3a9')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setMethod(pm.id as PaymentMethodType)}
                    className={`rounded border p-2.5 text-center font-mono text-xs font-bold transition-all ${
                      method === pm.id
                        ? 'shadow-stamp-sm border-[#165B33] bg-[#E6F4EC] text-[#104426]'
                        : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
                    }`}
                  >
                    <span className="block uppercase">{pm.id}</span>
                    <span className="text-[9px] font-normal text-[#526A5B]">
                      {vt('mb54d58df1de0')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Demo payment */}
            <div className="space-y-2 border-t border-[#D7E4DC] pt-2">
              {paymentError && (
                <p role="alert" className="text-xs text-[#DC2626]">
                  {paymentError}
                </p>
              )}
              <span className="block font-mono text-[10px] font-bold text-[#526A5B] uppercase">
                {vt('m39c28a79b58c')}
              </span>

              <Button
                type="button"
                className="shadow-stamp w-full border-[#166534] bg-[#15803D] font-bold hover:bg-[#166534]"
                disabled={simulating}
                onClick={handleSimulatePayment}
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                {simulating
                  ? vt('mf40a853e58a1')
                  : vt('m70a50553f1a4', {
                      v0: plan.price.toLocaleString(workflowLocale),
                    })}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full font-mono text-xs text-[#526A5B]"
                onClick={handleClose}
                disabled={simulating}
              >
                {vt('mad3eee4b019f')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
