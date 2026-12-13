'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { OperationBanner } from '@/components/common/OperationBanner';
import { useAuth } from '@/context/AuthContext';
import type { Vehicle, VehicleAvailabilityStatus } from '@/models';
import {
  createErrorFeedback,
  type OperationFeedback,
} from '@/services/operationFeedback';
import { vehicleService } from '@/services/vehicle.service';

type Feedback = { scope: string; result: OperationFeedback<Vehicle> };

export function VehicleAvailabilityPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const localMode = false;
  const queryKey = [
    'fleet',
    'vehicle-availability',
    userId,
    businessId,
  ] as const;
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const vehiclesQuery = useQuery({
    queryKey,
    queryFn: () => vehicleService.listVehicles(),
    enabled: localMode || Boolean(userId && businessId),
    refetchOnMount: 'always',
  });
  const vehicles = vehiclesQuery.data ?? [];

  const updateAvailability = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: VehicleAvailabilityStatus;
      scope: typeof queryKey;
      businessId: string;
    }) => vehicleService.safeUpdateAvailability(id, status),
    onSuccess: (result, variables) => {
      setFeedback({ scope: variables.businessId, result });
      if (result.success)
        void queryClient.invalidateQueries({ queryKey: variables.scope });
    },
    onError: (error, variables) => {
      setFeedback({
        scope: variables.businessId,
        result: createErrorFeedback<Vehicle>(
          error instanceof Error
            ? error.message
            : 'Could not update availability.',
        ),
      });
    },
  });

  const toggle = (vehicle: Vehicle) => {
    if (updateAvailability.isPending) return;
    const status = vehicle.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    updateAvailability.mutate({
      id: vehicle.id,
      status,
      scope: queryKey,
      businessId,
    });
  };

  return (
    <main className="space-y-5 p-6">
      <header>
        <h1 className="font-archivo text-2xl font-extrabold text-ink">
          Vehicle availability
        </h1>
        <p className="mt-2 text-ink-muted">
          Changes are checked against active assignments before the server saves
          them.
        </p>
      </header>

      <OperationBanner
        feedback={feedback?.scope === businessId ? feedback.result : null}
        onDismiss={() => setFeedback(null)}
      />

      {!localMode && !businessId && (
        <p role="alert">Select a fleet business first.</p>
      )}
      {!localMode && businessId && !userId && (
        <p role="alert">Sign in again to load vehicle availability.</p>
      )}
      {vehiclesQuery.isPending && vehiclesQuery.isFetching && (
        <p role="status">Loading vehicles…</p>
      )}
      {vehiclesQuery.isError && (
        <div
          role="alert"
          className="rounded-card border-2 border-red-interlock p-4"
        >
          Vehicle availability could not be loaded.{' '}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void vehiclesQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      )}
      {vehiclesQuery.data && vehicles.length === 0 && (
        <p>No vehicles are registered for this fleet business.</p>
      )}
      {vehicles.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line bg-white p-4">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-xs text-ink-muted uppercase">
                <th className="p-3">Vehicle</th>
                <th className="p-3">Status</th>
                <th className="p-3">Availability</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr
                  key={vehicle.id}
                  className="border-b border-line last:border-b-0"
                >
                  <td className="p-3 font-mono font-bold">
                    {vehicle.registrationNumber}
                  </td>
                  <td className="p-3">
                    {vehicle.status === 'ON_ASSIGNMENT'
                      ? 'On assignment'
                      : vehicle.status}
                  </td>
                  <td className="p-3">
                    {vehicle.status === 'ON_ASSIGNMENT' ? (
                      <span>Manage through the assignment</span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Mark ${vehicle.registrationNumber} ${vehicle.status === 'AVAILABLE' ? 'unavailable' : 'available'}`}
                        disabled={updateAvailability.isPending}
                        onClick={() => toggle(vehicle)}
                      >
                        {vehicle.status === 'AVAILABLE'
                          ? 'Mark unavailable'
                          : 'Mark available'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default VehicleAvailabilityPage;
