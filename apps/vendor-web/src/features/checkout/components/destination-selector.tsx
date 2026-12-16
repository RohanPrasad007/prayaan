'use client';

import { OperationalPin } from '@/features/locations/operational-pin';
import { MapPin } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { CheckoutDestination } from '@/types/service-contracts';
import { DeliveryContactSelector } from '@/features/contacts/contacts';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface DestinationSelectorProps {
  businessId?: string;
  destination: CheckoutDestination;
  onDestinationChange: (destination: CheckoutDestination) => void;
}

export function DestinationSelector({
  businessId,
  destination,
  onDestinationChange,
}: DestinationSelectorProps) {
  const vt = useWorkflowMessages();

  const cityInvalid = destination.city.trim().length < 2;
  const addressInvalid = destination.address.trim().length < 5;
  return (
    <Card className="shadow-earth-sm min-w-0 overflow-hidden border border-border bg-card [&_button]:h-auto [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal">
      <CardHeader className="flex flex-row items-center gap-2 border-b border-border bg-muted p-4">
        <MapPin aria-hidden="true" className="h-4 w-4 text-primary" />
        <CardTitle>{vt('m9c492c8c6bc4')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <p className="text-sm text-[#526A5B]">{vt('mcff36e7e9062')} </p>
        <OperationalPin
          businessId={businessId}
          city={destination.city}
          address={destination.address}
          kind="DELIVERY_GATE"
          value={destination.pin}
          onChange={(pin) => onDestinationChange({ ...destination, pin })}
          onAddressChange={(gate) =>
            onDestinationChange({ ...destination, ...gate })
          }
        />

        <div className="space-y-1.5">
          <label
            htmlFor="delivery-address"
            className="block text-sm font-medium"
          >
            {vt('meb4c6f564086')}
          </label>
          <Input
            id="delivery-address"
            autoComplete="street-address"
            value={destination.address}
            maxLength={500}
            aria-invalid={destination.address.length > 0 && addressInvalid}
            aria-describedby={
              addressInvalid ? 'delivery-address-help' : undefined
            }
            onChange={(event) =>
              onDestinationChange({
                ...destination,
                address: event.target.value,
                pin: undefined,
              })
            }
            required
          />
          {destination.address.length > 0 && addressInvalid && (
            <p id="delivery-address-help" className="text-xs text-[#9A3412]">
              {vt('m37ebb9377167')}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="delivery-city" className="block text-sm font-medium">
            {vt('m63d6121145d2')}
          </label>
          <Input
            id="delivery-city"
            autoComplete="address-level2"
            value={destination.city}
            maxLength={100}
            aria-invalid={destination.city.length > 0 && cityInvalid}
            aria-describedby={cityInvalid ? 'delivery-city-help' : undefined}
            onChange={(event) =>
              onDestinationChange({
                ...destination,
                pin: undefined,
                city: event.target.value,
              })
            }
            required
          />
          {destination.city.length > 0 && cityInvalid && (
            <p id="delivery-city-help" className="text-xs text-[#9A3412]">
              {vt('m24676c19ad1e')}
            </p>
          )}
        </div>
        <DeliveryContactSelector
          value={destination.deliveryContact}
          onChange={(deliveryContact) =>
            onDestinationChange({
              ...destination,
              deliveryContact,
              contactConfirmed: Boolean(deliveryContact),
            })
          }
        />
      </CardContent>
    </Card>
  );
}
