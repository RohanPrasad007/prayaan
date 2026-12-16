'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useId, useRef, useState } from 'react';
import { ActionHelp } from '@/components/action-help';
import { actionFailure, destinationRequirements } from '../action-guidance';
import { useRouter } from 'next/navigation';
import { orderApiService } from '@/services/api/order-api.service';
import { removeNegotiatedCartItems } from '@/services/api/negotiated-cart-storage';
import type { CheckoutDestination } from '@/types/service-contracts';
import { DestinationSelector } from './destination-selector';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { vendorQueryKeys } from '@/features/query/keys';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function NegotiatedOrderCheckout({
  agreementId,
  businessId,
  open,
  onOpenChange,
  confirmedDestination,
}: {
  agreementId: string;
  businessId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirmedDestination?: CheckoutDestination;
}) {
  const { user } = useAuth();
  return (
    <ScopedCheckout
      key={`${user?.id ?? ''}:${user?.email ?? ''}:${businessId}:${agreementId}`}
      agreementId={agreementId}
      businessId={businessId}
      open={open}
      onOpenChange={onOpenChange}
      confirmedDestination={confirmedDestination}
    />
  );
}
function ScopedCheckout({
  agreementId,
  businessId,
  open,
  onOpenChange,
  confirmedDestination,
}: {
  agreementId: string;
  businessId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirmedDestination?: CheckoutDestination;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const router = useRouter(),
    lock = useRef(false);
  const { user } = useAuth();
  const client = useQueryClient();
  const helpId = useId();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [draftDestination, setDestination] = useState<CheckoutDestination>({
      city: '',
      address: '',
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const destination = confirmedDestination ?? draftDestination;
  const conversion = useMutation({
    mutationKey: [
      ...vendorQueryKeys.orders(user?.id ?? '', businessId),
      'agreement',
      agreementId,
    ],
    retry: false,
    networkMode: 'always',
    mutationFn: async (input: CheckoutDestination) => {
      if (!user?.id || !businessId || !input.pin || !input.deliveryContact)
        throw new Error(
          'Confirm your business, delivery gate and receiver before opening this order.',
        );
      const existing = await client.fetchQuery({
        queryKey: [
          'vendor',
          'agreement-order',
          user.id,
          businessId,
          agreementId,
        ],
        queryFn: () =>
          orderApiService.findNegotiatedOrder(agreementId, businessId),
        staleTime: 0,
      });
      if (!active.current)
        throw new Error(
          'Vendor account changed. Check the accepted agreement before retrying.',
        );
      const orderId =
        existing?.orderId ??
        (await orderApiService.convertAgreementToOrder(
          agreementId,
          input.pin,
          input.deliveryContact,
        ));
      if (!active.current)
        throw new Error(
          'Vendor account changed. Check the original order outcome before retrying.',
        );
      await client.invalidateQueries({
        queryKey: vendorQueryKeys.orders(user.id, businessId),
        exact: true,
      });
      return orderId;
    },
  });
  const blockers = [
    ...(busy
      ? [
          'Checking or opening the priced order. Wait for the response; the same agreement must not be converted twice.',
        ]
      : []),
    ...(!businessId
      ? ['Select the authorized buyer business for this accepted agreement.']
      : []),
    ...destinationRequirements(destination),
  ];
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vt('m48904821f697')}</DialogTitle>
        </DialogHeader>
        <p>
          {vt('md58e27b2abba')} {BRAND_CONFIG.name} {vt('mbc4fb60c57da')}
        </p>
        {confirmedDestination ? (
          <section
            aria-label={vt('m56c0b4dd7c77')}
            className="space-y-2 rounded-xl border border-[#D7E4DC] bg-[#F0F5F2] p-4 text-sm"
          >
            <h3 className="font-semibold">{vt('m050dc62cb429')}</h3>
            <p>
              {destination.address} · {destination.city}
            </p>
            <p>
              {destination.deliveryContact?.contactName ?? vt('m9d39fd894d40')}{' '}
              ·{' '}
              {destination.deliveryContact?.contactPhone ?? vt('m4c764a2e572b')}
            </p>
            <p className="text-xs text-[#526A5B]">{vt('m77ab4fb484c3')} </p>
          </section>
        ) : (
          <DestinationSelector
            businessId={businessId}
            destination={destination}
            onDestinationChange={setDestination}
          />
        )}
        {error && <p role="alert">{error}</p>}
        <ActionHelp
          id={helpId}
          reasons={blockers}
          ready={vt('m56b7836820c4')}
        />
        <Button
          type="button"
          disabled={blockers.length > 0}
          aria-describedby={helpId}
          onClick={async () => {
            if (
              lock.current ||
              blockers.length > 0 ||
              !destination.pin ||
              !destination.contactConfirmed ||
              !destination.deliveryContact
            )
              return;
            lock.current = true;
            setBusy(true);
            setError('');
            try {
              const id = await conversion.mutateAsync(destination);
              if (!active.current) return;
              removeNegotiatedCartItems(businessId, [agreementId]);
              onOpenChange(false);
              router.replace(`/orders/${id}`);
            } catch (reason) {
              if (!active.current) return;
              setError(actionFailure(reason));
            } finally {
              lock.current = false;
              if (active.current) setBusy(false);
            }
          }}
        >
          {busy ? vt('mad651812c400') : vt('m464dc97cc06a')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
