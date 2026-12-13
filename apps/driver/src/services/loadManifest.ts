import type { DriverLoadManifest } from '@vt/api-contract';
import type { QuantityRecord, QuantityStage } from '@/src/models/evidence';
import { mobileApi } from './api/apiClient';
export type ManifestConsignment = DriverLoadManifest['consignments'][number];
export type ItemCounts = Record<string, string>;
export function itemQuantity(value: string): number {
  const text = value.trim();
  if (!/^\d+(?:\.\d{1,4})?$/.test(text))
    throw new Error(
      'Enter a nonnegative quantity with at most 4 decimal places.',
    );
  const [whole, fraction = ''] = text.split('.');
  const scaled = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
  const number = Number(text);
  if (
    !Number.isFinite(number) ||
    scaled > BigInt(Number.MAX_SAFE_INTEGER) ||
    BigInt(number.toFixed(4).replace('.', '')) !== scaled
  )
    throw new Error('Quantity is too large to record accurately.');
  return number;
}
export async function loadItemManifest(
  tripId: string,
  consignmentId: string,
  stage: QuantityStage,
): Promise<ManifestConsignment> {
  const manifest = await mobileApi.get<DriverLoadManifest>(
    `/api/v1/driver/trips/${encodeURIComponent(tripId)}/load-manifest`,
  );
  if (
    manifest.tripId !== tripId ||
    manifest.quantityPrecision !== '0.0001' ||
    !Array.isArray(manifest.consignments)
  )
    throw new Error(
      'Item manifest does not match this trip. Refresh before measuring.',
    );
  const matches = manifest.consignments.filter(
    (c) => c.consignmentId === consignmentId,
  );
  const cargo: ManifestConsignment | undefined = matches[0];
  if (
    matches.length !== 1 ||
    !cargo?.items?.length ||
    new Set(cargo.items.map((i) => i.orderItemId)).size !== cargo.items.length
  )
    throw new Error(
      'The selected consignment has no complete item manifest. Refresh before measuring.',
    );
  for (const item of cargo.items) {
    if (
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(
        item.orderItemId,
      ) ||
      !item.label?.trim() ||
      !item.unitCode?.trim()
    )
      throw new Error('Item manifest is incomplete. Refresh before measuring.');
    itemQuantity(item.orderedQuantity);
    if (stage === 'delivery' && item.loadedQuantity === null)
      throw new Error(
        'Every item needs a confirmed LOAD quantity before unloading.',
      );
    if (item.loadedQuantity !== null) itemQuantity(item.loadedQuantity);
  }
  return cargo;
}
export function restoreItemCounts(
  manifest: ManifestConsignment,
  record?: QuantityRecord,
): ItemCounts {
  if (!record)
    return Object.fromEntries(manifest.items.map((i) => [i.orderItemId, '']));
  const items = record.items;
  if (
    !items ||
    items.length !== manifest.items.length ||
    new Set(items.map((i) => i.orderItemId)).size !== items.length ||
    items.some(
      (i) => !manifest.items.some((line) => line.orderItemId === i.orderItemId),
    )
  )
    throw new Error(
      'Recorded item counts are incomplete. Refresh before continuing; do not replace a saved measurement.',
    );
  return Object.fromEntries(
    items.map((i) => [
      i.orderItemId,
      String(itemQuantity(String(i.actualQuantity))),
    ]),
  );
}
export function measurementItems(
  manifest: ManifestConsignment | null,
  counts: ItemCounts,
) {
  if (!manifest)
    throw new Error('Refresh the item manifest before submitting.');
  if (
    Object.keys(counts).length !== manifest.items.length ||
    Object.keys(counts).some(
      (id) => !manifest.items.some((i) => i.orderItemId === id),
    )
  )
    throw new Error('Enter exactly one count for every manifest item.');
  return manifest.items.map((i) => {
    try {
      return {
        orderItemId: i.orderItemId,
        actualQuantity: itemQuantity(counts[i.orderItemId] ?? ''),
      };
    } catch (error) {
      throw new Error(
        `${i.label} (${i.unitCode}): ${error instanceof Error ? error.message : 'Check quantity.'}`,
      );
    }
  });
}
export function measurementNote(note: string) {
  const value = note.trim();
  if (value && (value.length < 3 || value.length > 1000))
    throw new Error(
      'Discrepancy explanation must be 3–1000 characters, or left blank.',
    );
  return value || undefined;
}
