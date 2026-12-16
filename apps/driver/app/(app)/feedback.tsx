import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { feedbackCopy, feedbackFailure } from '@vt/i18n';
import type {
  FeedbackCategory,
  FeedbackDetail,
  FeedbackPage,
} from '@vt/api-contract';
import {
  Button,
  Card,
  Header,
  ScreenWrapper,
  TextInput,
} from '@/src/components';
import { Text } from '@/src/i18n/NativeText';
import { useAppLanguage } from '@/src/i18n/copy';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { mobileApi } from '@/src/services/api/apiClient';

export default function FeedbackScreen() {
  const driver = useAuthStore((state) => state.driver);
  return driver ? (
    <DriverFeedback key={driver.driverId} driverId={driver.driverId} />
  ) : null;
}
function DriverFeedback({ driverId }: { driverId: string }) {
  const language = useAppLanguage(),
    t = feedbackCopy(language),
    router = useRouter();
  const [category, setCategory] = useState<FeedbackCategory>('BUG'),
    [subject, setSubject] = useState(''),
    [description, setDescription] = useState(''),
    [reference, setReference] = useState(''),
    [body, setBody] = useState('');
  const [page, setPage] = useState<FeedbackPage>({
      items: [],
      nextOffset: null,
    }),
    [detail, setDetail] = useState<FeedbackDetail | null>(null);
  const [offset, setOffset] = useState(0),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const live = useRef(true),
    lock = useRef(false),
    attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      return mobileApi
        .get<FeedbackPage>(`/api/v1/feedback?offset=${offset}&limit=25`, {
          expectedDriverId: driverId,
        })
        .then((value) => {
          if (active) setPage(value);
        })
        .catch(() => {
          if (active) setError(t.failed);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [offset, refresh, t.failed, driverId]);
  const open = async (id: string) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const value = await mobileApi.get<FeedbackDetail>(
        `/api/v1/feedback/${id}`,
        { expectedDriverId: driverId },
      );
      if (live.current) {
        setDetail(value);
        setBody('');
      }
    } catch (error) {
      if (live.current) setError(feedbackFailure(language, error));
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  const save = async (reply: boolean) => {
    if (lock.current) return;
    if (
      reply
        ? body.trim().length < 2
        : subject.trim().length < 5 || description.trim().length < 10
    ) {
      setError(reply ? t.replyRequired : t.required);
      return;
    }
    const path =
      reply && detail
        ? `/api/v1/feedback/${detail.record.id}/actions`
        : '/api/v1/feedback';
    const payload =
      reply && detail
        ? { body: body.trim(), expectedVersion: detail.record.version }
        : {
            category,
            subject: subject.trim(),
            description: description.trim(),
            reference: reference.trim(),
            contextPath: '/(app)/(tabs)/profile',
          };
    const fingerprint = JSON.stringify({ path, payload });
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: Crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const value = await mobileApi.post<FeedbackDetail>(
        path,
        {
          ...payload,
          clientRequestId: attempt.current.key,
        },
        { expectedDriverId: driverId },
      );
      if (!live.current) return;
      setDetail(value);
      setBody('');
      if (!reply) {
        setSubject('');
        setDescription('');
        setReference('');
      }
      attempt.current = null;
      setOffset(0);
      setRefresh((n) => n + 1);
      setNotice(reply ? t.updated : t.saved);
    } catch (error) {
      if (live.current) setError(feedbackFailure(language, error));
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  return (
    <ScreenWrapper
      scrollable
      header={<Header title={t.title} showBack onBack={() => router.back()} />}
    >
      <View className="gap-4 pb-8">
        <Text>{t.intro}</Text>
        <Text className="text-xs text-on-surface-variant">{t.urgent}</Text>
        {!!error && (
          <Text accessibilityRole="alert" className="text-red-700">
            {error}
          </Text>
        )}
        {!!notice && (
          <Text accessibilityLiveRegion="polite" className="text-green-800">
            {notice}
          </Text>
        )}
        {detail ? (
          <>
            <Button
              title={t.back}
              variant="outline"
              disabled={busy}
              onPress={() => {
                setDetail(null);
                setBody('');
              }}
            />
            <Card
              title={detail.record.subject}
              subtitle={`FDB-${detail.record.id.slice(0, 8)} · ${t[detail.record.status]}`}
            >
              <View className="gap-3">
                <Text>{detail.record.description}</Text>
                {!!detail.record.reference && (
                  <Text>{detail.record.reference}</Text>
                )}
                {detail.events.map((event) => (
                  <View
                    key={event.id}
                    className="rounded-lg border border-outline-variant p-3"
                  >
                    <Text className="font-bold">
                      {event.author_kind === 'ADMIN' ? t.admin : t.you} ·{' '}
                      {t[event.status]}
                    </Text>
                    <Text>{event.body || t.activity}</Text>
                  </View>
                ))}
                {detail.record.status === 'RESOLVED' && <Text>{t.reopen}</Text>}
                <TextInput
                  label={t.reply}
                  accessibilityLabel={t.reply}
                  value={body}
                  onChangeText={setBody}
                  multiline
                  maxLength={4000}
                  editable={!busy}
                />
                <Button
                  title={t.sendReply}
                  loading={busy}
                  disabled={busy || body.trim().length < 2}
                  onPress={() => void save(true)}
                />
                <Button
                  title={t.refresh}
                  variant="outline"
                  disabled={busy}
                  onPress={async () => {
                    if (lock.current) return;
                    lock.current = true;
                    setBusy(true);
                    try {
                      const value = await mobileApi.get<FeedbackDetail>(
                        `/api/v1/feedback/${detail.record.id}`,
                        { expectedDriverId: driverId },
                      );
                      if (live.current) setDetail(value);
                    } catch (error) {
                      if (live.current)
                        setError(feedbackFailure(language, error));
                    } finally {
                      lock.current = false;
                      if (live.current) setBusy(false);
                    }
                  }}
                />
              </View>
            </Card>
          </>
        ) : (
          <>
            <Card title={t.new}>
              <View className="gap-3">
                <Text>{t.category}</Text>
                <View className="gap-2">
                  {(['BUG', 'SUGGESTION', 'GENERAL'] as const).map((value) => (
                    <Button
                      key={value}
                      title={t[value]}
                      variant={category === value ? 'primary' : 'outline'}
                      accessibilityState={{ selected: category === value }}
                      disabled={busy}
                      onPress={() => setCategory(value)}
                    />
                  ))}
                </View>
                <TextInput
                  label={t.subject}
                  accessibilityLabel={t.subject}
                  value={subject}
                  onChangeText={setSubject}
                  maxLength={160}
                  editable={!busy}
                />
                <TextInput
                  label={t.description}
                  accessibilityLabel={t.description}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  maxLength={4000}
                  editable={!busy}
                />
                <TextInput
                  label={t.reference}
                  accessibilityLabel={t.reference}
                  value={reference}
                  onChangeText={setReference}
                  maxLength={160}
                  editable={!busy}
                />
                <Button
                  title={t.send}
                  disabled={busy}
                  loading={busy}
                  onPress={() => void save(false)}
                />
              </View>
            </Card>
            <Card title={t.history}>
              <View className="gap-3">
                <Button
                  title={t.refresh}
                  variant="outline"
                  disabled={busy || loading}
                  onPress={() => setRefresh((n) => n + 1)}
                />
                {loading ? (
                  <Text>{t.loading}</Text>
                ) : page.items.length === 0 ? (
                  <Text>{t.empty}</Text>
                ) : (
                  page.items.map((row) => (
                    <Button
                      key={row.id}
                      title={`${row.subject} · ${t[row.status]}`}
                      variant="outline"
                      disabled={busy}
                      onPress={() => void open(row.id)}
                    />
                  ))
                )}
                {page.nextOffset !== null && (
                  <Button
                    title={t.more}
                    variant="outline"
                    disabled={loading || busy}
                    onPress={() => setOffset(page.nextOffset!)}
                  />
                )}
                {offset > 0 && (
                  <Button
                    title={t.back}
                    variant="outline"
                    disabled={loading || busy}
                    onPress={() => setOffset(0)}
                  />
                )}
              </View>
            </Card>
          </>
        )}
      </View>
    </ScreenWrapper>
  );
}
