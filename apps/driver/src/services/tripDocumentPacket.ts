import { packetDocumentPath } from '@vt/api-contract/document-file-policy';
import AsyncStorage from '@/src/storage/compatible-storage';
import { ACTIVE_DRIVER_KEY } from '@/src/repositories/local/SqliteSyncRepository';
import { ApiError, mobileApi } from './api/apiClient';
import * as files from './packetFileStore';
export interface PacketDocument {
  kind: string;
  status: string;
  source: string;
  official: boolean;
  issuerBusinessId: string | null;
  version: number | null;
  documentId: string | null;
  expiresAt: string | null;
  downloadUrl: string | null;
  notice: string;
}
export interface DocumentPacket {
  tripId: string;
  revision: string;
  generatedAt: string;
  consignments: {
    consignmentId: string;
    consignmentRef: string;
    documents: PacketDocument[];
  }[];
}
let cacheEpoch = 0;
const PREFIX = '@vt:trip-packet:';
const SCOPE = PREFIX + 'scope';
const LEASE = 24 * 60 * 60 * 1000;
interface Saved {
  packet: DocumentPacket;
  fetchedAt: number;
  downloads: Record<
    string,
    { uri: string; expiresAt: number; mimeType?: string }
  >;
}
const key = (driver: string, trip: string) =>
  PREFIX + encodeURIComponent(driver) + ':' + encodeURIComponent(trip);
export async function clearTripDocumentCache() {
  cacheEpoch++;
  // Metadata is the access index. Clear it even if a native module is unavailable.
  const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
    k.startsWith(PREFIX),
  );
  await AsyncStorage.multiRemove(keys);
  try {
    await files.deleteAllPacketFiles();
  } catch {
    /* No usable native store on older APKs/web. */
  }
}
async function scope() {
  const driver = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
  if (!driver)
    throw new Error('Sign in as the assigned driver to open documents.');
  const previous = await AsyncStorage.getItem(SCOPE);
  if (previous !== driver) {
    await clearTripDocumentCache();
    await AsyncStorage.setItem(SCOPE, driver);
  }
  return driver;
}
async function assertScope(driver: string, epoch: number) {
  if (
    cacheEpoch !== epoch ||
    (await AsyncStorage.getItem(ACTIVE_DRIVER_KEY)) !== driver
  )
    throw new Error('Account changed. Reopen documents.');
}
async function read(driver: string, trip: string): Promise<Saved | null> {
  const value = await AsyncStorage.getItem(key(driver, trip));
  return value ? JSON.parse(value) : null;
}
async function purge(driver: string, trip: string) {
  const saved = await read(driver, trip);
  await AsyncStorage.removeItem(key(driver, trip));
  await Promise.all(
    Object.values(saved?.downloads || {}).map((d) =>
      files.deletePacketFile(d.uri),
    ),
  );
}
export function documentAvailable(d: PacketDocument, now = Date.now()) {
  if (d.expiresAt && Date.parse(d.expiresAt) <= now) return false;
  try {
    packetDocumentPath(d);
    return true;
  } catch {
    return false;
  }
}
export async function loadDocumentPacket(
  trip: string,
): Promise<{ packet: DocumentPacket; offline: boolean; fetchedAt: number }> {
  const driver = await scope();
  const epoch = cacheEpoch;
  try {
    const packet = await mobileApi.get<DocumentPacket>(
      `/api/v1/trips/${encodeURIComponent(trip)}/document-packet`,
    );
    await assertScope(driver, epoch);
    if (
      packet.tripId !== trip ||
      !packet.revision ||
      !Array.isArray(packet.consignments)
    )
      throw new Error('Invalid packet response.');
    let previous = await read(driver, trip);
    if (previous && previous.packet.revision !== packet.revision) {
      await purge(driver, trip);
      previous = null;
    }
    const saved = {
      packet,
      fetchedAt: Date.now(),
      downloads: previous?.downloads || {},
    };
    await assertScope(driver, epoch);
    await AsyncStorage.setItem(key(driver, trip), JSON.stringify(saved));
    return { packet, offline: false, fetchedAt: saved.fetchedAt };
  } catch (error) {
    await assertScope(driver, epoch);
    if (
      error instanceof ApiError &&
      error.status >= 400 &&
      error.status < 500
    ) {
      await purge(driver, trip);
      throw error;
    }
    // Only a transport failure may use the previously authorized offline snapshot.
    if (error instanceof ApiError || !(error instanceof TypeError)) throw error;
    const saved = await read(driver, trip);
    if (!saved || Date.now() - saved.fetchedAt > LEASE) {
      await purge(driver, trip);
      throw new Error(
        'Offline copy expired or unavailable. Reconnect to refresh authorization.',
      );
    }
    return { packet: saved.packet, offline: true, fetchedAt: saved.fetchedAt };
  }
}
export async function openPacketDocument(trip: string, documentId: string) {
  const driver = await scope();
  const epoch = cacheEpoch;
  const { packet, offline } = await loadDocumentPacket(trip);
  await assertScope(driver, epoch);
  const doc = packet.consignments
    .flatMap((c) => c.documents)
    .find((d) => d.documentId === documentId);
  if (!doc || !documentAvailable(doc))
    throw new Error(
      'This document is missing, expired, restricted or not downloadable. Refresh the packet.',
    );
  const saved = await read(driver, trip);
  if (!saved) throw new Error('Packet changed. Refresh.');
  let copy = saved.downloads[documentId];
  if (
    copy &&
    (copy.expiresAt <= Date.now() || !(await files.packetFileExists(copy.uri)))
  ) {
    await files.deletePacketFile(copy.uri);
    delete saved.downloads[documentId];
    copy = undefined as any;
  }
  if (!copy) {
    if (offline)
      throw new Error(
        'This document has not been downloaded. Reconnect to save an offline copy.',
      );
    const owner = packet.consignments.find((c) => c.documents.includes(doc));
    const path = packetDocumentPath(doc, owner?.consignmentId);
    const file =
      doc.source === 'PARTY_SUPPLIED'
        ? await mobileApi.getDocumentFile(path)
        : {
            bytes: await mobileApi.getPdfBytes(path),
            extension: 'pdf',
            mimeType: 'application/pdf',
          };
    if (!documentAvailable(doc))
      throw Error('Document expired during download. Refresh the packet.');
    await assertScope(driver, epoch);
    const name = `${encodeURIComponent(driver)}_${encodeURIComponent(trip)}_${encodeURIComponent(documentId)}.${file.extension}`;
    const uri = await files.savePacketFile(name, file.bytes);
    try {
      await assertScope(driver, epoch);
    } catch (error) {
      await files.deletePacketFile(uri);
      throw error;
    }
    copy = {
      uri,
      mimeType: file.mimeType,
      expiresAt: Math.min(
        saved.fetchedAt + LEASE,
        doc.expiresAt ? Date.parse(doc.expiresAt) : Infinity,
      ),
    };
    saved.downloads[documentId] = copy;
    await AsyncStorage.setItem(key(driver, trip), JSON.stringify(saved));
  }
  await assertScope(driver, epoch);
  await files.sharePacketFile(
    copy.uri,
    async () => {
      await assertScope(driver, epoch);
      if (!documentAvailable(doc) || copy.expiresAt <= Date.now())
        throw Error('Document expired. Refresh the packet.');
    },
    copy.mimeType ?? 'application/pdf',
  );
}
