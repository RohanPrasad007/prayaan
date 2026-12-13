import Link from 'next/link';
import { Headphones, Mail } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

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
  const { supportEmail } = BRAND_CONFIG;

  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-muted-foreground"
        >
          <Link href="/dashboard" className="hover:text-foreground">
            Dashboard
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Support</span>
        </nav>
        <h1 className="font-space flex items-center gap-2 text-2xl font-bold text-foreground sm:text-3xl">
          <Headphones aria-hidden="true" className="h-7 w-7 text-primary" />
          Help &amp; Support
        </h1>
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle>Contact support</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {supportEmail ? (
            <>
              <p className="text-sm text-muted-foreground">
                Include your order reference if your question is about an order.
                The link opens a draft in your email app.
              </p>
              <Button asChild>
                <a href={`mailto:${supportEmail}`}>
                  <Mail aria-hidden="true" className="mr-2 h-4 w-4" />
                  Email {supportEmail}
                </a>
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              A support email is unavailable. For an order issue, use the
              reporting option on the order.
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="support-faq" className="space-y-3">
        <h2 id="support-faq" className="font-space text-lg font-bold">
          Frequently asked questions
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
