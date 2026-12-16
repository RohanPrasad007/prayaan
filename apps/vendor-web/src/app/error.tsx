'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RotateCw, ArrowLeft, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@vt/ui/components/separator';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
            {vt('m1a41dc9b26a3')}
          </Badge>
          {error.digest && (
            <Badge variant="outline" className="font-mono text-[10px]">
              {vt('m8d1cd5e656eb')} {error.digest}
            </Badge>
          )}
        </div>

        <h1 className="font-space text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {vt('mfb907c80d00d')}
        </h1>

        <p className="mx-auto max-w-md font-mono text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {workflowError(error) || vt('m43ddcf76f90a')}
        </p>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-muted/60 p-4 text-left font-mono text-xs">
        <strong className="block text-foreground">{vt('m2d0f7acf0941')}</strong>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {vt('mf2b2dac2bfb9')}
        </p>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
        <Button
          onClick={() => reset()}
          className="h-10 w-full px-5 text-xs font-semibold sm:w-auto"
        >
          <RotateCw className="mr-2 h-3.5 w-3.5" />
          {vt('m5bf860e8da7b')}
        </Button>

        <Button
          asChild
          variant="outline"
          className="h-10 w-full font-mono text-xs sm:w-auto"
        >
          <Link href="/">
            <ArrowLeft className="mr-2 h-3.5 w-3.5" />
            {vt('m16ec0c9189e8')}
          </Link>
        </Button>
      </div>

      <div className="font-mono text-[11px] text-muted-foreground">
        <Separator className="mb-4" />
        {vt('m3a8f71190847')}{' '}
        <Link
          href="/support"
          className="font-bold text-primary hover:underline"
        >
          {vt('m1f8ecc2426e4')}
        </Link>
        .
      </div>
    </div>
  );
}
