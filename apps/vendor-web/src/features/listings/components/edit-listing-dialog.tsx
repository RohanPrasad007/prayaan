'use client';
import type { ReactNode } from 'react';
import type { ProductListing } from '@/types/product';
import { ConnectedStockDialog } from './connected-stock-dialog';
import { ListingPackingEditor } from '@/features/packing/listing-packing-editor';
import { SalePackEditor } from '@/features/wholesale/sale-pack-editor';
import { ListingGateEditor } from '@/features/locations/listing-gate-editor';

export function EditListingDialog(props: {
  product: ProductListing;
  onListingUpdated: () => void;
  trigger?: ReactNode;
}) {
  return (
    <ConnectedStockDialog
      {...props}
      packingEditor={
        <>
          <ListingGateEditor
            key={props.product.id}
            product={props.product}
            onSaved={props.onListingUpdated}
          />
          <SalePackEditor
            product={props.product}
            onSaved={props.onListingUpdated}
          />
          <ListingPackingEditor
            product={props.product}
            onSaved={props.onListingUpdated}
          />
        </>
      }
    />
  );
}
