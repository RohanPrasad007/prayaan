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
              Current Active Plan
            </Button>
          ) : (
            <Button className="shadow-stamp w-full bg-[#165B33] text-xs font-bold text-white hover:bg-[#104426] sm:text-sm">
              Select {plan.name}
            </Button>
          ))}
      </DialogTrigger>

      <DialogContent className="max-w-md border border-[#165B33] bg-[#F6F9F7] p-6">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center justify-between text-lg font-bold text-[#112218]">
            <span className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#165B33]" />
              Subscription Checkout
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
              Demo payment recorded
            </p>
            {/* Receipt Summary */}
            <div className="space-y-1 rounded border border-[#D7E4DC] bg-white p-3 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-[#526A5B]">Plan:</span>
                <strong className="text-[#112218]">{plan.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">Amount:</span>
                <strong className="text-[#104426]">
                  ₹{lastPayment.amount.toLocaleString()}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">Reference:</span>
                <span className="text-[#112218]">
                  {lastPayment.transactionReference}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526A5B]">Payment Rail:</span>
                <span className="text-[#112218] uppercase">
                  {lastPayment.method}
                </span>
              </div>
            </div>

            <Button
              onClick={handleClose}
              className="shadow-stamp w-full font-bold"
            >
              Done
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
                  ₹{plan.price.toLocaleString()}
                </span>
              </div>
              <p className="pt-0.5 font-sans text-[11px] text-[#475D50]">
                {plan.description}
              </p>
              <div className="flex justify-between border-t border-[#D7E4DC] pt-1 text-[10px] text-[#526A5B]">
                <span>Billing Period: {plan.periodDays} Days</span>
                <span>
                  Allowance:{' '}
                  {plan.listingAllowance === 'unlimited'
                    ? 'Unlimited Lots'
                    : `${plan.listingAllowance} Lots`}
                </span>
              </div>
            </div>

            {/* Payment Method Selection */}
            <div className="space-y-1.5">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Select Payment Rail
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
                      Instant Rail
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
                Demo Checkout:
              </span>

              <Button
                type="button"
                className="shadow-stamp w-full border-[#166534] bg-[#15803D] font-bold hover:bg-[#166534]"
                disabled={simulating}
                onClick={handleSimulatePayment}
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                {simulating
                  ? 'Processing...'
                  : `Authorize Payment (₹${plan.price.toLocaleString()})`}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full font-mono text-xs text-[#526A5B]"
                onClick={handleClose}
                disabled={simulating}
              >
                Cancel Checkout
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
