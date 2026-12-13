'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RotateCw, ArrowLeft, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@vt/ui/components/separator';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error intercepted:', error);
  }, [error]);

  return (
    <div className="container mx-auto max-w-xl space-y-6 px-4 py-16 text-center sm:py-24">
      <div className="shadow-stamp-sm mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-primary/25 bg-accent text-primary">
        <ShieldAlert className="h-8 w-8" />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-center gap-2">
          <Badge
            variant="destructive"
            className="font-mono text-xs font-bold uppercase"
          >
            Resilience Boundary Intercepted
          </Badge>
          {error.digest && (
            <Badge variant="outline" className="font-mono text-[10px]">
              Digest: {error.digest}
            </Badge>
          )}
        </div>

        <h1 className="font-space text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Operational State Exception
        </h1>

        <p className="mx-auto max-w-md font-mono text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {error.message ||
            'An unexpected error occurred while processing this operation. Your local state and cart remain preserved.'}
        </p>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-muted/60 p-4 text-left font-mono text-xs">
        <strong className="block text-foreground">Fault Isolation:</strong>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          The application state is shielded. Retrying will replay the operation
          without duplicating orders, payments, or listing submissions.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
        <Button
          onClick={() => reset()}
          className="h-10 w-full px-5 text-xs font-semibold sm:w-auto"
        >
          <RotateCw className="mr-2 h-3.5 w-3.5" />
          Retry Operation &amp; Re-sync
        </Button>

        <Button
          asChild
          variant="outline"
          className="h-10 w-full font-mono text-xs sm:w-auto"
        >
          <Link href="/">
            <ArrowLeft className="mr-2 h-3.5 w-3.5" />
            Return to Dashboard
          </Link>
        </Button>
      </div>

      <div className="font-mono text-[11px] text-muted-foreground">
        <Separator className="mb-4" />
        Need help? Visit{' '}
        <Link
          href="/support"
          className="font-bold text-primary hover:underline"
        >
          Help &amp; Support
        </Link>
        .
      </div>
    </div>
  );
}
