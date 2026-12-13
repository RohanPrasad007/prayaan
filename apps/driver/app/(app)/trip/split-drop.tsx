import { Text, TextInput } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ScreenWrapper,
  Header,
  Button,
  Card,
  OTPInput,
} from '@/src/components';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useMeasurementSession } from '@/src/hooks/useMeasurementSession';
import AsyncStorage from '@/src/storage/compatible-storage';
import {
  getPoolExecution,
  completePoolStop,
  type PoolExecution,
} from '@/src/services/api/poolExecution';
import {
  getSplitExecution,
  queueSplitMeasurement,
  type SplitExecution,
} from '@/src/services/api/splitDelivery';
import {
  mobileApi,
  generateIdempotencyKey,
} from '@/src/services/api/apiClient';
type Draft = {
  weight: string;
  packages: string;
  items: Record<string, string>;
  note: string;
  unloadUri: string;
  proofUri: string;
  unloadId: string;
  proofId: string;
};
const blank: Draft = {
  weight: '',
  packages: '',
  items: {},
  note: '',
  unloadUri: '',
  proofUri: '',
  unloadId: '',
  proofId: '',
};
export default function SplitDropScreen() {
  useAppLanguage();
  const params = useLocalSearchParams<{
      tripId: string;
      consignmentId: string;
      dropId: string;
    }>(),
    driverId = useAuthStore((s) => s.driver?.driverId);
  return (
    <SplitDrop
      key={`${driverId}:${params.tripId}:${params.dropId}`}
      {...params}
      driverId={driverId ?? ''}
    />
  );
}
function SplitDrop({
  tripId,
  consignmentId,
  dropId,
  driverId,
}: {
  tripId: string;
  consignmentId: string;
  dropId: string;
  driverId: string;
}) {
  const router = useRouter(),
    { assertCurrent, isCurrent, savePhoto } = useMeasurementSession();
  const [route, setRoute] = useState<PoolExecution | null>(null),
    [state, setState] = useState<SplitExecution | null>(null),
    [draft, setDraft] = useState<Draft>(blank),
    [hydrated, setHydrated] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [otp, setOtp] = useState('');
  const lock = useRef(false),
    attempt = useRef<{ body: string; key: string } | null>(null),
    prepare = useRef<{ body: string; key: string } | null>(null),
    verify = useRef<{ body: string; key: string } | null>(null),
    generation = useRef(0);
  const storageKey = `vt:split-drop:${driverId}:${tripId}:${dropId}`;
  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (live && isCurrent()) {
          if (raw) setDraft({ ...blank, ...JSON.parse(raw) });
          setHydrated(true);
        }
      })
      .catch(() => {
        if (live)
          setError(
            'Saved drop draft could not be read. Reopen before measuring.',
          );
      });
    return () => {
      live = false;
    };
  }, [storageKey, isCurrent]);
  useEffect(() => {
    if (hydrated && isCurrent())
      void AsyncStorage.setItem(storageKey, JSON.stringify(draft)).catch(() => {
        if (isCurrent())
          setError('Draft storage failed. Keep this screen open and retry.');
      });
  }, [draft, hydrated, storageKey, isCurrent]);
  const load = useCallback(async () => {
    const current = ++generation.current;
    assertCurrent();
    const [r, s] = await Promise.all([
      getPoolExecution(tripId),
      getSplitExecution(tripId, consignmentId),
    ]);
    assertCurrent();
    if (current === generation.current) {
      setRoute(r);
      setState(s);
    }
  }, [tripId, consignmentId, assertCurrent]);
  useFocusEffect(
    useCallback(() => {
      void load().catch((e) => {
        if (isCurrent()) setError(String(e.message ?? e));
      });
      return () => {
        generation.current++;
      };
    }, [load, isCurrent]),
  );
  const drop = state?.drops.find((d) => d.id === dropId),
    current = route?.nextStop?.splitDropId === dropId;
  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      assertCurrent();
      await work();
    } catch (e) {
      if (isCurrent()) setError(e instanceof Error ? e.message : String(e));
    } finally {
      lock.current = false;
      if (isCurrent()) setBusy(false);
    }
  };
  const capture = (kind: 'unload' | 'proof') =>
    run(async () => {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      assertCurrent();
      if (!permission.granted)
        throw Error(
          'Camera permission is required to capture this gate’s own evidence.',
        );
      const photo = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      assertCurrent();
      if (photo.canceled) return;
      const uri = photo.assets[0]?.uri;
      if (!uri) throw Error('Photo was not captured.');
      setDraft((d) => ({
        ...d,
        [kind === 'unload' ? 'unloadUri' : 'proofUri']: uri,
        [kind === 'unload' ? 'unloadId' : 'proofId']: '',
      }));
    });
  const upload = async (kind: 'unload' | 'proof') => {
    if (kind === 'unload' && drop?.measurement)
      return drop.measurement.evidenceId;
    const existing = kind === 'unload' ? draft.unloadId : draft.proofId;
    if (existing) return existing;
    const uri = kind === 'unload' ? draft.unloadUri : draft.proofUri;
    if (!uri) throw Error('Capture a separate photo for this action first.');
    const saved = await savePhoto({
      tripId,
      consignmentId,
      stage: 'delivery',
      type: kind === 'unload' ? 'cargo_delivered' : 'document_sign',
      localUri: uri,
      capturedAt: new Date().toISOString(),
    });
    assertCurrent();
    if (!saved.success) throw Error(saved.error.message);
    if (saved.data.syncStatus !== 'confirmed')
      throw Error('Photo upload is not yet confirmed.');
    setDraft((d) => ({
      ...d,
      [kind === 'unload' ? 'unloadId' : 'proofId']: saved.data.evidenceId,
    }));
    return saved.data.evidenceId;
  };
  const measure = () =>
    run(async () => {
      if (!route || !state?.loaded || !current || !drop)
        throw Error('Refresh the current split stop before measuring.');
      if (
        !/^\d{1,10}(?:\.\d{1,3})?$/.test(draft.weight) ||
        !/^\d{1,7}$/.test(draft.packages) ||
        Number(draft.packages) > 1_000_000
      )
        throw Error(
          'Enter actual kilograms (up to three decimals) and whole packages.',
        );
      const items = state.loaded.items.map((i) => {
        const quantity = draft.items[i.orderItemId] ?? '';
        if (!/^\d{1,14}(?:\.\d{1,4})?$/.test(quantity))
          throw Error(
            'Enter every loaded item once, including explicit zero quantities.',
          );
        return { orderItemId: i.orderItemId, quantity };
      });
      if (drop.measurement && draft.note.trim().length < 5)
        throw Error(
          'Explain the correction before replacing a saved measurement.',
        );
      const evidenceId = await upload('unload');
      assertCurrent();
      const body = {
        expectedTripVersion: route.tripVersion,
        weightKg: draft.weight,
        packageCount: Number(draft.packages),
        items,
        evidenceId,
        ...(draft.note.trim() ? { varianceNote: draft.note.trim() } : {}),
        ...(drop.measurement
          ? {
              correction: {
                expectedRevision: drop.measurement.revision,
                reason: draft.note.trim(),
              },
            }
          : {}),
      };
      const fingerprint = JSON.stringify(body);
      if (attempt.current?.body !== fingerprint)
        attempt.current = {
          body: fingerprint,
          key: generateIdempotencyKey('split-measure'),
        };
      const operation = await queueSplitMeasurement(
        driverId,
        tripId,
        dropId,
        body,
        attempt.current.key,
      );
      assertCurrent();
      if (operation.status === 'conflict') {
        attempt.current = null;
        throw Error(
          operation.errorMessage ??
            operation.conflictReason ??
            'Review the saved action in Sync.',
        );
      }
      if (operation.status !== 'confirmed') {
        setNotice(
          'Saved in Sync with its original key. Reconnect as this Driver; the server will revalidate the stop and route. Do not create another measurement.',
        );
        return;
      }
      setNotice(
        'Measurement confirmed. Any variance needs Fleet review before receipt.',
      );
      await load();
    });
  const prepareDrop = () =>
    run(async () => {
      if (!route || !current) throw Error('Refresh the current stop.');
      const evidenceId = await upload('proof');
      const body = JSON.stringify({ version: route.tripVersion, evidenceId });
      if (prepare.current?.body !== body)
        prepare.current = {
          body,
          key: generateIdempotencyKey('split-prepare'),
        };
      await completePoolStop(
        tripId,
        route.nextStop!.id,
        route.tripVersion,
        evidenceId,
        prepare.current.key,
      );
      assertCurrent();
      await load();
    });
  const verifyReceipt = () =>
    run(async () => {
      if (!route || !drop?.prepared || !/^\d{6}$/.test(otp))
        throw Error('Enter this gate’s six-digit receiver code.');
      const body = {
          expectedTripVersion: route.tripVersion,
          otp,
          evidenceId: drop.prepared.evidenceId,
        },
        identity = JSON.stringify(body);
      if (verify.current?.body !== identity)
        verify.current = {
          body: identity,
          key: generateIdempotencyKey('split-receipt'),
        };
      const receipt = await mobileApi.post<any>(
        `/api/v1/driver/trips/${tripId}/split-drops/${dropId}/verify-receipt`,
        body,
        { idempotencyKey: verify.current.key },
      );
      assertCurrent();
      if (
        receipt?.tripId !== tripId ||
        receipt.splitDropId !== dropId ||
        receipt.deliveryComplete !== true ||
        receipt.buyerConfirmationRequired !== false
      )
        throw Error(
          'This gate’s final receipt was not confirmed. Refresh before retrying.',
        );
      setOtp('');
      await load();
      setNotice(
        'Goods received at this gate. Its receipt is complete; no additional Buyer email confirmation is required.',
      );
    });
  const field = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
  ) => (
    <View key={label}>
      <Text>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        editable={!busy && !drop?.prepared}
        className="border rounded p-3 text-on-surface"
      />
    </View>
  );
  return (
    <ScreenWrapper>
      <Header
        title={driverCopy('SPLIT DELIVERY')}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {error ? <Text accessibilityRole="alert">{error}</Text> : null}
        {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
        <Button
          title={driverCopy('REFRESH DROP AND ROUTE')}
          onPress={() => void run(load)}
          disabled={busy}
        />
        {drop && (
          <Card
            title={driverCopy('DROP {value0}', { value0: drop.sequence + 1 })}
          >
            <Text>{String(drop.address.address ?? drop.address.city)}</Text>
            <Text>
              {driverCopy('Approved: {value0} kg · {value1} packages', {
                value0: drop.plannedWeightKg,
                value1: drop.plannedPackageCount,
              })}
            </Text>
            {drop.items.map((i) => (
              <Text key={i.orderItemId}>
                {state?.loaded?.items.find(
                  (l) => l.orderItemId === i.orderItemId,
                )?.title ?? i.orderItemId}
                : {i.quantity}
              </Text>
            ))}
            <Text>
              {driverCopy('Actual loaded: {value0} kg · {value1} packages', {
                value0: state?.loaded?.weightKg ?? driverCopy('Unknown'),
                value1: state?.loaded?.packageCount ?? driverCopy('Unknown'),
              })}
            </Text>
            <Text>
              {driverCopy(
                'Not yet physically unloaded: {value0} kg · {value1} packages',
                {
                  value0: state?.remaining?.weightKg ?? driverCopy('Unknown'),
                  value1:
                    state?.remaining?.packageCount ?? driverCopy('Unknown'),
                },
              )}
            </Text>
            {state?.remaining && (
              <>
                <Text>{driverCopy('Remaining item quantities')}</Text>
                {state.remaining.items.map((i) => (
                  <Text key={i.orderItemId}>
                    {state.loaded?.items.find(
                      (l) => l.orderItemId === i.orderItemId,
                    )?.title ?? i.orderItemId}
                    : {i.quantity}
                  </Text>
                ))}
              </>
            )}
            {state?.reconciliation && (
              <Text>
                {driverCopy(
                  'Fleet-accounted shortage (not unloaded): {value0} kg · {value1} packages',
                  {
                    value0: state.reconciliation.weightKg,
                    value1: state.reconciliation.packageCount,
                  },
                )}{' '}
                · {state.reconciliation.reason}
              </Text>
            )}
            {drop.measurement && (
              <Text>
                {driverCopy(
                  'Saved measurement: {value0} kg · {value1} packages',
                  {
                    value0: drop.measurement.weightKg,
                    value1: drop.measurement.packageCount,
                  },
                )}{' '}
                · {drop.measurement.status}
              </Text>
            )}
            {drop.receipt ? (
              <Text>
                {driverCopy('Receiver signed')}:{' '}
                {new Date(drop.receipt.verifiedAt).toLocaleString()}
              </Text>
            ) : !current ? (
              <Text>
                {driverCopy(
                  'This is not the next route stop. Complete earlier stops in order.',
                )}
              </Text>
            ) : (
              <>
                {!drop.prepared && (
                  <>
                    {field(
                      driverCopy('Actual weight (kg)'),
                      draft.weight,
                      (weight) => setDraft((d) => ({ ...d, weight })),
                    )}
                    {field(
                      driverCopy('Actual package count'),
                      draft.packages,
                      (packages) => setDraft((d) => ({ ...d, packages })),
                    )}
                    {state?.loaded?.items.map((i) =>
                      field(
                        driverCopy('Actual quantity · {value0}', {
                          value0: i.title ?? i.orderItemId,
                        }),
                        draft.items[i.orderItemId] ?? '',
                        (quantity) =>
                          setDraft((d) => ({
                            ...d,
                            items: { ...d.items, [i.orderItemId]: quantity },
                          })),
                      ),
                    )}
                    <Text>
                      {driverCopy('Variance or correction explanation')}
                    </Text>
                    <TextInput
                      accessibilityLabel={driverCopy(
                        'Variance or correction explanation',
                      )}
                      value={draft.note}
                      onChangeText={(note) => setDraft((d) => ({ ...d, note }))}
                      editable={!busy}
                      multiline
                      className="border p-3 text-on-surface"
                    />
                    <Button
                      title={driverCopy(
                        draft.unloadUri
                          ? 'REPLACE UNLOADING PHOTO'
                          : 'CAPTURE UNLOADING PHOTO',
                      )}
                      onPress={() => void capture('unload')}
                      disabled={busy || !!drop.measurement}
                    />
                    <Button
                      title={driverCopy(
                        drop.measurement
                          ? 'CORRECT THIS DROP MEASUREMENT'
                          : 'SAVE THIS DROP MEASUREMENT',
                      )}
                      onPress={() => void measure()}
                      disabled={busy || !hydrated}
                    />
                    <Button
                      title={driverCopy(
                        draft.proofUri
                          ? 'REPLACE DELIVERY PHOTO'
                          : 'CAPTURE SEPARATE DELIVERY PHOTO',
                      )}
                      onPress={() => void capture('proof')}
                      disabled={busy}
                    />
                    <Button
                      title={driverCopy('PREPARE THIS DROP RECEIPT')}
                      onPress={() => void prepareDrop()}
                      disabled={
                        busy ||
                        !drop.measurement ||
                        !['RECORDED', 'RESOLVED'].includes(
                          drop.measurement.status,
                        )
                      }
                    />
                  </>
                )}
                {drop.prepared && (
                  <>
                    <Text>
                      {driverCopy(
                        'Buyer must issue this gate’s receipt code. Codes require an online response and are never queued.',
                      )}
                    </Text>
                    <OTPInput
                      label={driverCopy('Receiver code')}
                      value={otp}
                      onChange={setOtp}
                      disabled={busy}
                    />
                    <Button
                      title={driverCopy('VERIFY THIS DROP RECEIPT')}
                      onPress={() => void verifyReceipt()}
                      disabled={busy}
                    />
                  </>
                )}
              </>
            )}
          </Card>
        )}
        <Text>
          {driverCopy(
            'Offline photo drafts remain on this device. Quantity mutations with uploaded evidence use Sync; stale routes require review. A partial receipt never closes the whole consignment.',
          )}
        </Text>
        <Button
          title={driverCopy('RETURN TO CURRENT ROUTE')}
          variant="outline"
          onPress={() =>
            router.replace({
              pathname: '/(app)/trip/pooled',
              params: { tripId },
            })
          }
        />
      </ScrollView>
    </ScreenWrapper>
  );
}
