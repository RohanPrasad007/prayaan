'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileQuestion, PackageSearch } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function NotFound() {
  const vt = useWorkflowMessages();

  return (
    <div className="container mx-auto flex max-w-md flex-col items-center justify-center space-y-5 px-4 py-20 text-center">
      <div className="shadow-stamp-sm flex h-16 w-16 items-center justify-center rounded-full border border-primary/25 bg-accent text-primary">
        <FileQuestion className="h-8 w-8" />
      </div>

      <div className="space-y-1">
        <Badge
          variant="outline"
          className="font-mono text-xs text-primary uppercase"
        >
          {vt('m7d04f7431bbf')}
        </Badge>
        <h2 className="font-space text-2xl font-bold text-foreground sm:text-3xl">
          {vt('mcb2f00d1e554')}
        </h2>
        <p className="font-mono text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {vt('mf168554c4d3b')}
        </p>
      </div>

      <div className="flex w-full flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
        <Button asChild className="w-full text-xs font-semibold sm:w-auto">
          <Link href="/catalogue">
            <PackageSearch className="mr-1.5 h-3.5 w-3.5" />
            {vt('m37708b5e498c')}
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          className="w-full font-mono text-xs sm:w-auto"
        >
          <Link href="/">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            {vt('m16ec0c9189e8')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
