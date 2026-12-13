import { createClient } from '@supabase/supabase-js';
import type { RealtimeTokenGrant } from '@vt/api-contract';
import { vtFetch } from '@/lib/api-client';

/** The API remains the source of truth; a broadcast only requests a refetch. */
export async function subscribeToOfferChanges(
  offerId: string,
  onChange: () => void,
  onConnected: (connected: boolean) => void,
): Promise<() => void> {
  const topic = `offer:${offerId}`;
  const readGrant = async () => {
    const { data } = await vtFetch<RealtimeTokenGrant>(
      '/api/v1/realtime/token',
      {
        params: { topic },
        cache: 'no-store',
      },
    );
    if (
      data.topic !== topic ||
      data.private !== true ||
      data.event !== 'changed'
    ) {
      throw new Error('Unexpected Realtime grant');
    }
    return data;
  };
  const initial = await readGrant();
  let cached = initial;
  let refreshAt =
    Date.now() + Math.max(0, initial.expiresInSeconds - 60) * 1000;
  const client = createClient(initial.supabaseUrl, initial.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    accessToken: async () => {
      if (Date.now() >= refreshAt) {
        const fresh = await readGrant();
        if (
          fresh.supabaseUrl !== initial.supabaseUrl ||
          fresh.publishableKey !== initial.publishableKey
        ) {
          throw new Error('Realtime project changed');
        }
        cached = fresh;
        refreshAt =
          Date.now() + Math.max(0, fresh.expiresInSeconds - 60) * 1000;
      }
      return cached.token;
    },
  });
  // Supply the first grant before joining; the callback refreshes it later.
  client.realtime.setAuth(initial.token);
  const channel = client
    .channel(topic, { config: { private: true } })
    .on('broadcast', { event: 'changed' }, onChange)
    .subscribe((status) => {
      onConnected(status === 'SUBSCRIBED');
    });
  return () => {
    onConnected(false);
    void client.removeChannel(channel);
  };
}
