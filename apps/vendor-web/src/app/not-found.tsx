import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileQuestion, PackageSearch } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function NotFound() {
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
          404 Not Found
        </Badge>
        <h2 className="font-space text-2xl font-bold text-foreground sm:text-3xl">
          Page Not Found
        </h2>
        <p className="font-mono text-xs leading-relaxed text-muted-foreground sm:text-sm">
          The requested wholesale corridor page or commodity listing could not
          be found. Check the URL or browse the active marketplace.
        </p>
      </div>

      <div className="flex w-full flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
        <Button asChild className="w-full text-xs font-semibold sm:w-auto">
          <Link href="/catalogue">
            <PackageSearch className="mr-1.5 h-3.5 w-3.5" />
            Browse Catalogue
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          className="w-full font-mono text-xs sm:w-auto"
        >
          <Link href="/">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Return to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
