import React, { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Text } from '@/src/i18n/NativeText';
import { driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { ScreenWrapper, Header, Button, Card } from '@/src/components';
import { useMeasurementSession } from '@/src/hooks/useMeasurementSession';
import {
  getSplitExecution,
  type SplitExecution,
} from '@/src/services/api/splitDelivery';
export function SplitDeliverySummary({
  tripId,
  consignmentId,
}: {
  tripId: string;
  consignmentId: string;
}) {
  useAppLanguage();
  const router = useRouter(),
    { assertCurrent, isCurrent } = useMeasurementSession();
  const [data, setData] = useState<SplitExecution | null>(null),
    [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      assertCurrent();
      const result = await getSplitExecution(tripId, consignmentId);
      assertCurrent();
      setData(result);
      setError('');
    } catch (e) {
      if (isCurrent()) setError(e instanceof Error ? e.message : String(e));
    }
  }, [tripId, consignmentId, assertCurrent, isCurrent]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <ScreenWrapper>
      <Header
        title={driverCopy('SPLIT DELIVERY')}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {error ? <Text accessibilityRole="alert">{error}</Text> : null}
        <Button
          title={driverCopy('REFRESH DROP AND ROUTE')}
          onPress={() => void load()}
        />
        {data && (
          <>
            <Text>
              {driverCopy('Consignment state: {value0}', {
                value0: data.parentStatus,
              })}
            </Text>
            <Text>
              {driverCopy('Actual loaded: {value0} kg · {value1} packages', {
                value0: data.loaded?.weightKg ?? driverCopy('Unknown'),
                value1: data.loaded?.packageCount ?? driverCopy('Unknown'),
              })}
            </Text>
            <Text>
              {driverCopy(
                'Physical unload total: {value0} kg · {value1} packages',
                {
                  value0: data.unloaded?.weightKg ?? driverCopy('Unknown'),
                  value1: data.unloaded?.packageCount ?? driverCopy('Unknown'),
                },
              )}
            </Text>
            {data.drops.map((d) => (
              <Card
                key={d.id}
                title={driverCopy('DROP {value0}', { value0: d.sequence + 1 })}
              >
                <Text>{String(d.address.address ?? d.address.city)}</Text>
                <Text>
                  {driverCopy(
                    'Saved measurement: {value0} kg · {value1} packages',
                    {
                      value0: d.measurement?.weightKg ?? driverCopy('Unknown'),
                      value1:
                        d.measurement?.packageCount ?? driverCopy('Unknown'),
                    },
                  )}
                </Text>
                {d.measurement?.items.map((i) => (
                  <Text key={i.orderItemId}>
                    {i.title ?? i.orderItemId}: {i.quantity}
                  </Text>
                ))}
                <Text>
                  {d.receipt
                    ? driverCopy('Receiver signed')
                    : driverCopy('Receiver receipt pending')}
                </Text>
                {d.receipt && <Text>{d.receipt.verifiedAt}</Text>}
              </Card>
            ))}
            {data.reconciliation && (
              <Text>
                {driverCopy(
                  'Fleet-accounted shortage (not unloaded): {value0} kg · {value1} packages',
                  {
                    value0: data.reconciliation.weightKg,
                    value1: data.reconciliation.packageCount,
                  },
                )}{' '}
                · {data.reconciliation.reason}
              </Text>
            )}
            <Text>
              {driverCopy(
                'Each gate’s verified Buyer PIN is its final receipt. The parent completes after all required drops and quantity reconciliation. Receipt does not confirm payment or an official document.',
              )}
            </Text>
          </>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
