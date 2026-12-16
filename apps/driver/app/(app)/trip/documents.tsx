import { useAuthStore } from '@/src/stores/useAuthStore';
import { Text } from '@/src/i18n/NativeText';
import {
  driverError,
  driverCopy,
  driverLocale,
  useAppLanguage,
} from '@/src/i18n/copy';

import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import {
  ScreenWrapper,
  Header,
  Button,
  Card,
  LoadingIndicator,
} from '@/src/components';
import {
  documentAvailable,
  loadDocumentPacket,
  openPacketDocument,
  type DocumentPacket,
} from '@/src/services/tripDocumentPacket';
export default function TripDocuments() {
  const driverId = useAuthStore((state) => state.driver?.driverId);
  return <TripDocumentsContent key={driverId || 'signed-out'} />;
}
function TripDocumentsContent() {
  useAppLanguage();

  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const router = useRouter();
  const [packet, setPacket] = useState<DocumentPacket | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, boolean>>({});
  const lock = useRef(false);
  const revision = useRef(0);
  const load = useCallback(async () => {
    const request = ++revision.current;
    setLoading(true);
    setError('');
    setPacket(null);
    try {
      if (!tripId) throw new Error('Open documents from a selected trip.');
      const result = await loadDocumentPacket(tripId);
      if (request === revision.current) {
        setPacket(result.packet);
        setOffline(result.offline);
      }
    } catch (error) {
      if (request === revision.current)
        setError(
          error instanceof Error ? error.message : 'Could not load packet.',
        );
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, [tripId]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        revision.current++;
      };
    }, [load]),
  );
  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Trip documents')}
          showBack
          onBack={() => router.back()}
        />
      }
    >
      <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <Text className="text-xs text-on-surface-variant">
          {driverCopy(
            'Private shipment records. Drafts and simulations are not official transport documents. Saved copies expire within 24 hours and clear on sign-out/account changes. Copies exported to other apps are outside this app.',
          )}
        </Text>
        {loading && (
          <LoadingIndicator
            label={driverCopy('Loading authorized packet...')}
          />
        )}
        {!!error && <Text accessibilityRole="alert">{driverError(error)}</Text>}
        <Button
          title={driverCopy('REFRESH DOCUMENTS')}
          variant="outline"
          onPress={() => void load()}
          disabled={loading}
        />
        {offline && (
          <Text>
            {driverCopy(
              'Offline snapshot · status may have changed. Reconnect to refresh authorization and versions.',
            )}
          </Text>
        )}
        {packet && packet.consignments.length === 0 && (
          <Text>{driverCopy('No documents for this trip.')}</Text>
        )}
        {packet?.consignments.map((c) => (
          <Card key={c.consignmentId} title={c.consignmentRef} className="mt-3">
            {c.documents.length === 0 && (
              <Text>{driverCopy('No documents for this consignment.')}</Text>
            )}
            {c.documents.map((d, index) => (
              <View
                key={driverCopy('{value0}-{value1}', {
                  value0: d.kind,
                  value1: index,
                })}
                className="gap-2 mb-4"
              >
                <Text className="font-space-bold">
                  {d.kind.replace(/_/g, ' ')} · {d.status.replace(/_/g, ' ')}
                </Text>
                <Text>{d.notice}</Text>
                <Button
                  title={driverCopy('Document details')}
                  variant="outline"
                  accessibilityState={{
                    expanded: !!details[`${c.consignmentId}:${index}`],
                  }}
                  onPress={() =>
                    setDetails((prior) => ({
                      ...prior,
                      [`${c.consignmentId}:${index}`]:
                        !prior[`${c.consignmentId}:${index}`],
                    }))
                  }
                />
                {details[`${c.consignmentId}:${index}`] && (
                  <Text>
                    {driverCopy(
                      'Source: {value0} · issuer:  {value1} · version:  {value2}',
                      {
                        value0: d.source,
                        value1:
                          d.issuerBusinessId || driverCopy('not provided'),
                        value2: d.version ?? driverCopy('not issued'),
                      },
                    )}
                  </Text>
                )}
                {d.expiresAt && (
                  <Text>
                    {driverCopy('Expires: {value0}', {
                      value0: new Date(d.expiresAt).toLocaleString(
                        driverLocale(),
                      ),
                    })}
                  </Text>
                )}
                {!documentAvailable(d) && (
                  <Text className="text-sm font-work text-on-surface-variant">
                    {driverCopy(
                      d.expiresAt && Date.parse(d.expiresAt) <= Date.now()
                        ? 'This document has expired. Refresh documents to check for an updated file.'
                        : 'No downloadable file is available. Refresh documents or contact Fleet.',
                    )}
                  </Text>
                )}
                {documentAvailable(d) && (
                  <Button
                    title={
                      busy === d.documentId
                        ? driverCopy('OPENING…')
                        : d.source === 'PARTY_SUPPLIED'
                          ? driverCopy('SAVE / OPEN E-WAY FILE')
                          : driverCopy('SAVE / OPEN PDF')
                    }
                    disabled={!!busy}
                    onPress={async () => {
                      if (lock.current || !tripId || !d.documentId) return;
                      lock.current = true;
                      setBusy(d.documentId);
                      setError('');
                      try {
                        await openPacketDocument(tripId, d.documentId);
                      } catch (error) {
                        setError(
                          error instanceof Error
                            ? error.message
                            : 'PDF unavailable.',
                        );
                      } finally {
                        lock.current = false;
                        setBusy(null);
                      }
                    }}
                  />
                )}
              </View>
            ))}
          </Card>
        ))}
      </View>
    </ScreenWrapper>
  );
}
