import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import React, { useCallback, useState } from 'react';
import { View, Alert, Linking } from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  Button,
  Card,
  Header,
  ScreenWrapper,
  LoadingIndicator,
} from '@/src/components';
import {
  loadTripEway,
  partyEvidenceUrl,
  ewayStatus,
  type TripEway,
} from '@/src/services/partyEway';
import { useAuthStore } from '@/src/stores/useAuthStore';

export default function EWayBillScreen() {
  useAppLanguage();

  const router = useRouter();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const driverId = useAuthStore((s) => s.driver?.driverId);
  const [checkedAt, setCheckedAt] = useState(0);
  const [data, setData] = useState<TripEway | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      // Manual refresh starts a new request generation as well as a new effect.
      let generation = revision;
      const load = async () => {
        const request = ++generation;
        setData(null);
        setLoading(true);
        setError(null);
        try {
          if (!driverId)
            throw new Error('Sign in as the assigned driver to view evidence.');
          const result = await loadTripEway(tripId || '');
          if (
            active &&
            request === generation &&
            useAuthStore.getState().driver?.driverId === driverId
          ) {
            setData(result);
            setCheckedAt(Date.now());
          }
        } catch (e) {
          if (active && request === generation)
            setError(
              e instanceof Error
                ? e.message
                : 'Evidence unavailable. Reconnect and retry.',
            );
        } finally {
          if (active && request === generation) setLoading(false);
        }
      };
      void load();
      const timer = setInterval(() => void load(), 60000);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [tripId, driverId, revision]),
  );
  const open = async (consignmentId: string, billId: string) => {
    if (opening || !tripId || !driverId) return;
    setOpening(true);
    try {
      const url = await partyEvidenceUrl(tripId, consignmentId, billId);
      if (useAuthStore.getState().driver?.driverId !== driverId) return;
      await Linking.openURL(url);
    } catch (e) {
      setData(null);
      Alert.alert(
        driverCopy('Evidence unavailable'),
        e instanceof Error ? e.message : 'Reconnect and retry.',
      );
      setRevision((r) => r + 1);
    } finally {
      setOpening(false);
    }
  };
  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('E-Way Evidence')}
          subtitle={driverCopy('Party-issued documents')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <Card>
        <Text>
          {driverCopy(
            'Party-supplied records and independent manual review are not government verification.',
          )}
        </Text>
        <Text>
          {driverCopy(
            'Reconnect to refresh. Offline or failed requests cannot confirm current evidence. Pickup and departure are rechecked by the server.',
          )}
        </Text>
      </Card>
      {loading && <LoadingIndicator />}
      {error && (
        <Text accessibilityRole="alert">
          {driverCopy('Evidence unavailable: {value0}', { value0: error })}
        </Text>
      )}
      {data && (
        <>
          <Card>
            <Text>
              {data.manualReviewReady
                ? driverCopy('Driver documents manually reviewed')
                : driverCopy(
                    'MANUAL_DOCUMENT_REVIEW_REQUIRED — Ask your fleet operator to arrange driver document review.',
                  )}
            </Text>
            <Text>
              {data.vehicleNumber
                ? driverCopy('Assigned vehicle: {value0}', {
                    value0: data.vehicleNumber,
                  })
                : driverCopy(
                    'Assigned vehicle number unavailable; ask your fleet operator to confirm the match.',
                  )}
            </Text>
          </Card>
          {!data.consignments.length && (
            <Text>{driverCopy('No consignments found for this trip.')}</Text>
          )}
          {data.consignments.map((c) => {
            const bill = c.evidence.bills.find(
              (b) => b.decision_version === c.evidence.decision.version,
            );
            return (
              <Card key={c.id}>
                <Text>
                  {driverCopy('Consignment {value0}', { value0: c.ref })}
                </Text>
                <Text>
                  {ewayStatus(c.evidence, data.vehicleNumber, checkedAt)}
                </Text>
                {bill && (
                  <View>
                    <Text>
                      {driverCopy('Bill {value0} · Vehicle {value1}', {
                        value0: bill.bill_number,
                        value1: bill.vehicle_number,
                      })}
                    </Text>
                    <Text>
                      {driverCopy('Valid until {value0}', {
                        value0: bill.valid_until,
                      })}
                    </Text>
                    {['PARTY_SUPPLIED', 'MANUALLY_REVIEWED'].includes(
                      bill.status,
                    ) &&
                      Date.parse(bill.valid_until) > checkedAt && (
                        <Button
                          title={driverCopy('OPEN PARTY EVIDENCE {value0}', {
                            value0: c.ref,
                          })}
                          disabled={opening}
                          onPress={() => void open(c.id, bill.id)}
                        />
                      )}
                  </View>
                )}
              </Card>
            );
          })}
        </>
      )}
      <Button
        title={driverCopy('REFRESH EVIDENCE')}
        disabled={loading}
        onPress={() => setRevision((r) => r + 1)}
      />
      <Button
        title={driverCopy('RETURN TO TRIP')}
        variant="outline"
        onPress={() => router.back()}
      />
    </ScreenWrapper>
  );
}
