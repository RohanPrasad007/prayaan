'use client';

import dynamic from 'next/dynamic';

const View = dynamic(() => import('./view').then((module) => module.SubscriptionBillingPage), { ssr: false });

export default function Page() {
  return <View />;
}
