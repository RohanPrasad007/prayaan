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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

type Feedback = { scope: string; result: OperationFeedback<Vehicle> };

export function VehicleAvailabilityPage() {
  const vt = useWorkflowMessages();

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
          {vt('m49c75d9e32d9')}
        </h1>
        <p className="mt-2 text-ink-muted">{vt('m5e26317edb19')}</p>
      </header>

      <OperationBanner
        feedback={feedback?.scope === businessId ? feedback.result : null}
        onDismiss={() => setFeedback(null)}
      />

      {!localMode && !businessId && <p role="alert">{vt('m2fe5e2a98b85')}</p>}
      {!localMode && businessId && !userId && (
        <p role="alert">{vt('mdd3b436ba3fa')}</p>
      )}
      {vehiclesQuery.isPending && vehiclesQuery.isFetching && (
        <p role="status">{vt('me6d4c5ba32bf')}</p>
      )}
      {vehiclesQuery.isError && (
        <div
          role="alert"
          className="rounded-card border-2 border-red-interlock p-4"
        >
          {vt('md9a78eadc2bc')}{' '}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void vehiclesQuery.refetch()}
          >
            {vt('m942087cc2d41')}
          </Button>
        </div>
      )}
      {vehiclesQuery.data && vehicles.length === 0 && (
        <p>{vt('m9fecad1f7088')}</p>
      )}
      {vehicles.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line bg-white p-4">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-xs text-ink-muted uppercase">
                <th className="p-3">{vt('ma62394ba4acc')}</th>
                <th className="p-3">{vt('m920e413c7d41')}</th>
                <th className="p-3">{vt('m12f67f8539c4')}</th>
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
                      ? vt('m04011145b164')
                      : vehicle.status}
                  </td>
                  <td className="p-3">
                    {vehicle.status === 'ON_ASSIGNMENT' ? (
                      <span>{vt('m5d64bbc6c9b3')}</span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={vt('m65b80ef0c8ec', {
                          v0: vehicle.registrationNumber,
                          v1:
                            vehicle.status === 'AVAILABLE'
                              ? vt('mba691ba042bc')
                              : vt('mddd9818abacf'),
                        })}
                        disabled={updateAvailability.isPending}
                        onClick={() => toggle(vehicle)}
                      >
                        {vehicle.status === 'AVAILABLE'
                          ? vt('m183892a265fe')
                          : vt('m8d3d280eb790')}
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
