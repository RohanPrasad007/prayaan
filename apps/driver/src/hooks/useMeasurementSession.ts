import { useCallback, useEffect, useRef } from 'react';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { evidenceRepository } from '@/src/repositories';
import type { EvidenceItem } from '@/src/models/evidence';
export function useMeasurementSession() {
  const driverId = useAuthStore((s) => s.driver?.driverId),
    alive = useRef(true);
  const photos = useRef(new Map<string, EvidenceItem>());
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const isCurrent = useCallback(
    () =>
      alive.current &&
      !!driverId &&
      useAuthStore.getState().driver?.driverId === driverId,
    [driverId],
  );
  const assertCurrent = useCallback(() => {
    if (!isCurrent())
      throw new Error(
        'Driver account changed. Reopen the shipment before measuring.',
      );
  }, [isCurrent]);
  const savePhoto = useCallback(
    async (photo: Omit<EvidenceItem, 'evidenceId' | 'syncStatus'>) => {
      assertCurrent();
      const key = JSON.stringify([
        photo.tripId,
        photo.consignmentId,
        photo.stage,
        photo.type,
        photo.localUri,
      ]);
      const prior = photos.current.get(key);
      if (prior) return { success: true as const, data: prior };
      const result = await evidenceRepository.saveEvidencePhoto(photo);
      assertCurrent();
      if (result.success && result.data.syncStatus === 'confirmed')
        photos.current.set(key, result.data);
      return result;
    },
    [assertCurrent],
  );
  return { assertCurrent, isCurrent, savePhoto };
}
