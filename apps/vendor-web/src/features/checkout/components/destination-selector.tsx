'use client';

import { OperationalPin } from '@/features/locations/operational-pin';
import { MapPin } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { CheckoutDestination } from '@/types/service-contracts';
import { DeliveryContactSelector } from '@/features/contacts/contacts';

interface DestinationSelectorProps {
  destination: CheckoutDestination;
  onDestinationChange: (destination: CheckoutDestination) => void;
}

export function DestinationSelector({
  destination,
  onDestinationChange,
}: DestinationSelectorProps) {
  const cityInvalid = destination.city.trim().length < 2;
  const addressInvalid = destination.address.trim().length < 5;
  return (
    <Card className="shadow-earth-sm overflow-hidden border border-border bg-card">
      <CardHeader className="flex flex-row items-center gap-2 border-b border-border bg-muted p-4">
        <MapPin aria-hidden="true" className="h-4 w-4 text-primary" />
        <CardTitle>Delivery destination</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="space-y-1.5">
          <label
            htmlFor="delivery-address"
            className="block text-sm font-medium"
          >
            Delivery address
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
          {addressInvalid && (
            <p id="delivery-address-help" className="text-xs text-[#9A3412]">
              Enter at least 5 characters for the delivery address. A
              4-character address cannot be booked.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="delivery-city" className="block text-sm font-medium">
            Delivery city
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
          {cityInvalid && (
            <p id="delivery-city-help" className="text-xs text-[#9A3412]">
              Enter a delivery city of at least 2 characters.
            </p>
          )}
        </div>
        <OperationalPin
          city={destination.city}
          address={destination.address}
          kind="DELIVERY_GATE"
          value={destination.pin}
          onChange={(pin) => onDestinationChange({ ...destination, pin })}
          onAddressChange={(gate) =>
            onDestinationChange({ ...destination, ...gate })
          }
        />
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
