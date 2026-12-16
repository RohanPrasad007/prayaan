'use client';
import Link from 'next/link';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function NotFound() {
  const vt = useWorkflowMessages();

  return (
    <main className="grid min-h-screen place-content-center gap-4 bg-sand-canvas text-center text-ink">
      <h1 className="font-archivo text-page-title">{vt('ma469ab4ca4e5')}</h1>
      <Link className="text-rust underline" href="/dashboard">
        {vt('mf085ee865703')}
      </Link>
    </main>
  );
}
