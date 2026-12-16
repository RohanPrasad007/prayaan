'use client';
import Link from 'next/link';
import { FleetBankBeneficiary } from '@/features/bank/FreightBankPayments';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function FreightPaymentsPage() {
  const vt = useWorkflowMessages();
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-archivo text-3xl font-bold tracking-tight text-ink">
          {vt('m9eff27146dde')}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          {vt('freightDemoSeparate')}
        </p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <FleetBankBeneficiary />
        <section className="space-y-4 rounded-card border border-line bg-white p-5">
          <h2 className="font-archivo text-xl font-bold">
            {vt('freightRequestPayments')}
          </h2>
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed">
            <li>{vt('freightPaymentStepOne')}</li>
            <li>{vt('freightPaymentStepTwo')}</li>
            <li>{vt('freightPaymentStepThree')}</li>
          </ol>
          <Link
            href="/transport-requests"
            className="inline-flex min-h-11 items-center justify-center rounded bg-green-900 px-4 py-3 font-semibold text-white"
          >
            {vt('freightOpenPayments')}
          </Link>
          <Link
            href="/quotes"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-sage underline"
          >
            {vt('freightTariffTitle')}
          </Link>
        </section>
      </div>
    </main>
  );
}
