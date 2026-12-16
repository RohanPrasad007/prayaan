'use client';
import Link from 'next/link';
import { Headphones, Mail } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

const questions = [
  {
    title: 'How often can I update an asking price?',
    answer:
      'Sellers can update an asking price twice per listing per calendar day in India Standard Time. Negotiated offers and RFQ bids have their own terms.',
  },
  {
    title: 'How do demo order payments work?',
    answer:
      'Checkout records a simulated 20% goods advance. Accepted freight is included in the advance if agreed before payment or added to the remaining balance if agreed later. The balance can be recorded after delivery. No money moves.',
  },
  {
    title: 'How do I report a problem with an order?',
    answer:
      'Open the order and choose Report an issue. Include the affected consignment and any evidence that helps explain the problem.',
  },
  {
    title: 'Where can I check shipment progress?',
    answer:
      'Open an order to see its consignments and any available trip updates recorded by the fleet or driver.',
  },
];

export default function SupportPage() {
  const vt = useWorkflowMessages();

  const { supportEmail } = BRAND_CONFIG;

  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="space-y-2">
        <nav
          aria-label={vt('m2bd873d6c734')}
          className="flex items-center gap-2 font-mono text-xs text-muted-foreground"
        >
          <Link href="/dashboard" className="hover:text-foreground">
            {vt('m67b696468610')}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{vt('mbe91940b79f4')}</span>
        </nav>
        <h1 className="font-space flex items-center gap-2 text-2xl font-bold text-foreground sm:text-3xl">
          <Headphones aria-hidden="true" className="h-7 w-7 text-primary" />
          {vt('m1f8ecc2426e4')}
        </h1>
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle>{vt('m814f4ed2d5bd')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {supportEmail ? (
            <>
              <p className="text-sm text-muted-foreground">
                {vt('mb90b2a1cfb15')}
              </p>
              <Button asChild>
                <a href={`mailto:${supportEmail}`}>
                  <Mail aria-hidden="true" className="mr-2 h-4 w-4" />
                  {vt('m969ccbd3cf63')} {supportEmail}
                </a>
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {vt('mdd17a4917be2')}
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="support-faq" className="space-y-3">
        <h2 id="support-faq" className="font-space text-lg font-bold">
          {vt('me956a9404b46')}
        </h2>
        {questions.map(({ title, answer }) => (
          <details
            key={title}
            className="rounded-lg border border-border bg-card p-4"
          >
            <summary className="cursor-pointer font-semibold">{title}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{answer}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
