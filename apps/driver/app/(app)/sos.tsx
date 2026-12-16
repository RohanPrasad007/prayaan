import {
  sosLocationState,
  confirmedFleetAlert,
} from '@/src/services/sosPresentation';
import { Text } from '@/src/i18n/NativeText';
import {
  driverCopy,
  driverError,
  driverLocale,
  useAppLanguage,
} from '@/src/i18n/copy';
import { APP_CONFIG } from '@/src/constants/config';
import { TripLocationContext } from '@/src/components/trip/TripLocationContext';
import { Button, Card, Header, ScreenWrapper } from '@/src/components';
import type { LocationPoint, Trip } from '@/src/models';
import { tripRepository } from '@/src/repositories';
import { mobileApi, generateIdempotencyKey } from '@/src/services/api';
import { LocationService } from '@/src/services/locationService';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, MapPin, PhoneCall } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';

type AlertReceipt = { recordedAt: string; recipientCount: number };

export default function SOSEmergencyScreen() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  return (
    <SOSContent key={`${driverId || 'signed-out'}:${tripId || 'active'}`} />
  );
}
function SOSContent() {
  useAppLanguage();

  const router = useRouter();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const driver = useAuthStore((state) => state.driver);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [location, setLocation] = useState<LocationPoint | null>(null);
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState<AlertReceipt | null>(null);
  const alertKey = useRef<string | null>(null);
  const alertBody = useRef<{
    tripId?: string;
    location?: {
      latitude: number;
      longitude: number;
      accuracyMeters?: number;
      capturedAt: string;
    };
  } | null>(null);
  const [sendError, setSendError] = useState('');
  const [showLocation, setShowLocation] = useState(false);
  const sendLock = useRef(false);
  const gps = sosLocationState(location);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = tripId
        ? await tripRepository.getTripById(tripId)
        : await tripRepository.getActiveTrip();
      if (!active || !result.success || !result.data) return;
      const currentTrip = result.data;
      setTrip(currentTrip);
      if (currentTrip.lastLocation && !currentTrip.lastLocation.isSimulated) {
        setLocation(currentTrip.lastLocation);
      }
      const fix = await LocationService.getCurrentPosition(currentTrip.tripId);
      if (active && fix.success && fix.data && !fix.data.isSimulated)
        setLocation(fix.data);
    };
    void load().catch(() => {
      // Calling emergency services and alerting the fleet remain available without trip data.
    });
    return () => {
      active = false;
    };
  }, [tripId]);

  const openDialer = async (number: string) => {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      Alert.alert(
        driverCopy('Dialer unavailable'),
        driverCopy('Please dial {value0} directly from your phone.', {
          value0: number,
        }),
      );
    }
  };

  const sendFleetAlert = async () => {
    if (
      sending ||
      receipt ||
      sendLock.current ||
      !driver?.driverId ||
      useAuthStore.getState().driver?.driverId !== driver.driverId
    )
      return;
    sendLock.current = true;
    setSending(true);
    setSendError('');
    try {
      const freshLocation =
        location && sosLocationState(location).fresh
          ? {
              latitude: location.latitude,
              longitude: location.longitude,
              accuracyMeters: location.accuracyMeters,
              capturedAt: location.capturedAt,
            }
          : undefined;
      alertKey.current ??= generateIdempotencyKey('sos');
      alertBody.current ??= {
        tripId: trip?.tripId,
        location: freshLocation,
      };
      const saved = await mobileApi.post<AlertReceipt>(
        '/api/v1/driver/sos',
        alertBody.current,
        { idempotencyKey: alertKey.current },
      );
      if (useAuthStore.getState().driver?.driverId !== driver.driverId) return;
      if (!confirmedFleetAlert(saved)) {
        throw new Error('The server did not confirm the fleet alert.');
      }
      setReceipt(saved);
    } catch (error) {
      if (useAuthStore.getState().driver?.driverId !== driver.driverId) return;
      setSendError(
        driverError(
          error instanceof Error
            ? error.message
            : 'The server did not confirm the fleet alert.',
        ),
      );
      Alert.alert(
        driverCopy('Fleet alert not sent'),
        driverCopy('{value0} Call 112 directly if you need emergency help.', {
          value0:
            error instanceof Error
              ? error.message
              : `Could not contact ${APP_CONFIG.BRAND_NAME}.`,
        }),
      );
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  };

  return (
    <ScreenWrapper
      scrollable={false}
      header={
        <Header
          title={driverCopy('Emergency help')}
          subtitle={driverCopy('Call services or alert your fleet')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 40,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}
      >
        <Card level={2} className="mb-4 border-red-500/40 bg-red-500/10">
          <View className="flex-row items-start gap-3">
            <AlertTriangle size={22} color="#BA1A1A" />
            <Text className="flex-1 text-xs font-work text-red-900 leading-relaxed">
              {driverCopy(
                'If anyone is in danger, call emergency services now. A fleet alert only appears in {value0}; it does not dispatch police, an ambulance, or rescue.',
                { value0: APP_CONFIG.BRAND_NAME },
              )}
            </Text>
          </View>
        </Card>
        <Card
          level={1}
          title={driverCopy('Call emergency services')}
          className="mb-4"
        >
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void openDialer('112')}
            className="mt-2 flex-row items-center justify-center rounded bg-red-700 px-4 py-4"
          >
            <PhoneCall size={20} color="#FFFFFF" />
            <Text className="ml-2 font-mono-bold text-white">
              {driverCopy('OPEN DIALER FOR 112')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void openDialer('1033')}
            className="mt-3 items-center rounded border border-outline px-4 py-3"
          >
            <Text className="font-mono-bold text-on-surface">
              {driverCopy('OPEN DIALER FOR HIGHWAY HELPLINE 1033')}
            </Text>
          </TouchableOpacity>
          <Text className="mt-3 text-xs font-work text-on-surface-variant">
            {driverCopy(
              'Opening the dialer does not place or confirm a call. Complete the call on your phone.',
            )}
          </Text>
        </Card>

        <Card
          level={1}
          title={driverCopy('Alert fleet owner in {value0}', {
            value0: APP_CONFIG.BRAND_NAME,
          })}
          className="mb-4"
        >
          <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
            {driverCopy(
              'This records an urgent alert in the fleet {value0}  inbox. It does not confirm that a person has seen it.',
              { value0: APP_CONFIG.BRAND_NAME },
            )}
          </Text>
          <View className="mt-3 flex-row items-center gap-2">
            <MapPin size={15} color="#4B6355" />
            <Text className="flex-1 text-xs font-mono text-on-surface-variant">
              {location && !location.isSimulated
                ? driverCopy('Last GPS fix: {value0}, {value1} at {value2}', {
                    value0: location.latitude.toFixed(4),
                    value1: location.longitude.toFixed(4),
                    value2: new Date(location.capturedAt).toLocaleTimeString(
                      driverLocale(),
                    ),
                  })
                : driverCopy(
                    'Current GPS unavailable; the alert can still be sent.',
                  )}
            </Text>
          </View>
          <Text className="mt-2 text-xs font-mono text-on-surface-variant">
            {driverCopy('Driver: {value0} {value1}', {
              value0: driver?.fullName || driverCopy('Signed-in driver'),
              value1: trip
                ? ` · ${driverCopy('Trip ID ends {value0}', { value0: trip.tripId.slice(-8) })}`
                : '',
            })}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            className="mt-2 text-sm font-work text-on-surface-variant"
          >
            {driverCopy(
              gps.fresh
                ? 'Fresh GPS will be included in the alert.'
                : 'No fresh GPS. The alert can still be sent without a current position.',
            )}
            {gps.ageSeconds !== undefined
              ? ` · ${driverCopy('GPS age: {value0} seconds', { value0: gps.ageSeconds })}`
              : ''}
          </Text>
          {sendError && (
            <View accessibilityRole="alert" className="mt-3 gap-2">
              <Text className="text-sm font-space-bold text-status-blocked">
                {driverCopy('Fleet alert not sent')}
              </Text>
              <Text className="text-sm font-work">{sendError}</Text>
            </View>
          )}
          {receipt ? (
            <Text className="mt-4 font-mono-bold text-on-surface">
              {driverCopy(
                'Fleet inbox alert recorded at  {value0} for  {value1} member(s).',
                {
                  value0: new Date(receipt.recordedAt).toLocaleTimeString(
                    driverLocale(),
                  ),
                  value1: receipt.recipientCount,
                },
              )}
            </Text>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: sending, busy: sending }}
              disabled={sending}
              onPress={() =>
                Alert.alert(
                  driverCopy('Send urgent fleet alert?'),
                  driverCopy(
                    '{value0} will record an SOS alert for your fleet team. For immediate rescue, call 112 separately.',
                    { value0: APP_CONFIG.BRAND_NAME },
                  ),
                  [
                    { text: driverCopy('Cancel'), style: 'cancel' },
                    {
                      text: driverCopy('Send alert'),
                      onPress: () => void sendFleetAlert(),
                    },
                  ],
                )
              }
              className={`mt-4 items-center rounded px-4 py-4 ${!sending ? 'bg-red-700' : 'bg-stone-400'}`}
            >
              <Text className="font-mono-bold text-white">
                {sending
                  ? driverCopy('SENDING ALERT...')
                  : driverCopy('SEND FLEET SOS ALERT')}
              </Text>
            </TouchableOpacity>
          )}
        </Card>
        {trip && (
          <>
            <Button
              title={driverCopy('Trip location details')}
              variant="outline"
              accessibilityState={{ expanded: showLocation }}
              onPress={() => setShowLocation(!showLocation)}
            />
            {showLocation && <TripLocationContext trip={trip} />}
            <Button
              title={driverCopy('Report Incident')}
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/(app)/incident/report',
                  params: { tripId: trip.tripId },
                })
              }
            />
          </>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
