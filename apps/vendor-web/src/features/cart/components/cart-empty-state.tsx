'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingCart, PackageSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export function CartEmptyState() {
  const vt = useWorkflowMessages();

  return (
    <div className="py-12">
      <EmptyState
        icon={ShoppingCart}
        title={vt('m5bd2e4695d2d')}
        description={vt('md22d366797f0')}
        action={
          <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row">
            <Button asChild className="shadow-stamp font-bold">
              <Link href="/catalogue">
                <PackageSearch className="mr-2 h-4 w-4" />
                {vt('m485225c746e3')}{' '}
              </Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
