'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingCart, PackageSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export function CartEmptyState() {
  return (
    <div className="py-12">
      <EmptyState
        icon={ShoppingCart}
        title="Your Wholesale Cart is Empty"
        description="Explore live APMC mandi commodity listings to build multi-supplier consignments with pooled highway freight coordination."
        action={
          <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row">
            <Button asChild className="shadow-stamp font-bold">
              <Link href="/catalogue">
                <PackageSearch className="mr-2 h-4 w-4" />
                Browse Wholesale Catalogue
              </Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
