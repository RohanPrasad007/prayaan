'use client';
import {
  OperationalPin,
  type ConfirmedPin,
} from '@/features/locations/operational-pin';

import React, { useState } from 'react';
import { SearchableSelect } from './searchable-taxonomy-select';
import { declaredPack } from '@/lib/sale-units';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Package,
  CheckCircle2,
  AlertCircle,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import { SUPPORTED_UNITS } from '@/lib/constants';
import { VendorSubscription } from '@/types/subscription';
import { listingService } from '@/services';
import { CreateListingDto } from '@/types/service-contracts';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { isValidUuid } from '@/lib/api-client';
import { vendorPublicEnv } from '@/env/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ListingPackingFields } from '@/features/packing/listing-packing-fields';
import { toBackendUnit } from '@/lib/unit-adapter';
import type { VendorLotPackingSelection } from '@vt/api-contract';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

interface CreateListingDialogProps {
  subscription: VendorSubscription;
  onListingCreated: () => void;
  trigger?: React.ReactNode;
}

const CONNECTED_LISTING_UNITS = [
  'Piece',
  'Bag',
  'Box',
  'Carton',
  'Kilogram',
  'Quintal',
  'Tonne',
  'MT',
  'Litre',
];

export function CreateListingDialog({
  subscription,
  onListingCreated,
  trigger,
}: CreateListingDialogProps) {
  const router = useRouter();
  const { activeBusinessId } = useWorkspace();
  const { user } = useAuth();
  const effectiveBizId =
    (activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : '') ||
    (user?.business?.id && isValidUuid(user.business.id)
      ? user.business.id
      : '');

  const [open, setOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [commodity, setCommodity] = useState('');
  const [customCommodity, setCustomCommodity] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [customSubcategory, setCustomSubcategory] = useState('');
  const taxonomyQuery = useQuery({
    queryKey: ['listing-taxonomy'],
    queryFn: () => listingService.getListingTaxonomy(),
    enabled: open,
  });
  const taxonomy = taxonomyQuery.data ?? [];
  const categoryOptions = [
    ...new Set(taxonomy.map((row) => row.category_name)),
    'Other',
  ];
  const subcategoryOptions =
    category === 'Other'
      ? ['Other']
      : [
          ...new Set(
            taxonomy
              .filter((row) => row.category_name === category)
              .map((row) => row.subcategory_name)
              .filter((name): name is string => !!name),
          ),
          'Other',
        ];
  const commodityOptions =
    category === 'Other' || subcategory === 'Other'
      ? ['Other']
      : [
          ...new Set(
            taxonomy
              .filter(
                (row) =>
                  row.category_name === category &&
                  row.subcategory_name === subcategory,
              )
              .map((row) => row.name),
          ),
          'Other',
        ];
  const [title, setTitle] = useState('');
  const [salePackDraft, setSalePackDraft] = useState<{
    scope: string;
    value: string;
  }>();
  const [variety, setVariety] = useState('');
  const [grade, setGrade] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [originPin, setOriginPin] = useState<ConfirmedPin>();
  const [originCity, setOriginCity] = useState('');
  const [unit, setUnit] = useState<string>('');
  const [customUnit, setCustomUnit] = useState('');
  const [availableQuantity, setAvailableQuantity] = useState<number>(0);
  const [minimumOrderQuantity, setMinimumOrderQuantity] = useState<number>(0);
  const [sellerAskingPricePerUnit, setSellerAskingPricePerUnit] =
    useState<number>(0);
  const [packagingType, setPackagingType] = useState('');
  const [packing, setPacking] = useState<{
    scope: string;
    links: readonly VendorLotPackingSelection[];
  }>();
  const [packingValid, setPackingValid] = useState(false);
  const packingUnit =
    unit && CONNECTED_LISTING_UNITS.includes(unit) ? toBackendUnit(unit) : '';
  const packingScope = `${effectiveBizId}:${packingUnit}`;
  const salePackScope = `${user?.id ?? ''}:${packingScope}`;
  const salePack =
    salePackDraft?.scope === salePackScope ? salePackDraft.value : '';
  const packingLinks = packing?.scope === packingScope ? packing.links : [];

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isEntitled =
    subscription.entitlementActive && subscription.status === 'active';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveBizId) {
      setError(
        'Merchant business registration required before creating listings. Redirecting to onboarding...',
      );
      setTimeout(() => {
        router.push('/onboarding');
      }, 1200);
      return;
    }
    if (!isEntitled) {
      setError(
        subscription.status === 'none'
          ? 'Active subscription required. Choose a plan to publish lots.'
          : 'Active subscription entitlement is required to publish listings. Please renew your plan.',
      );
      return;
    }
    if (!title.trim()) {
      setError('Listing title is required.');
      return;
    }
    if (
      !category ||
      (category === 'Other' && customCategory.trim().length < 2) ||
      !subcategory ||
      (subcategory === 'Other' && customSubcategory.trim().length < 2) ||
      !commodity ||
      (commodity === 'Other' && customCommodity.trim().length < 2)
    ) {
      setError('Select or enter a category, subcategory, and product type.');
      return;
    }
    if (!unit || !CONNECTED_LISTING_UNITS.includes(unit)) {
      setError('Select a supported listing unit.');
      return;
    }
    if (originCity.trim().length < 2 || originCity.trim().length > 100) {
      setError('Enter the actual pickup city (2–100 characters).');
      return;
    }
    if (
      originLocation.trim().length < 2 ||
      originLocation.trim().length > 180
    ) {
      setError('Enter a pickup location name (2–180 characters).');
      return;
    }
    if (minimumOrderQuantity <= 0) {
      setError('Minimum order quantity must be greater than zero.');
      return;
    }
    if (availableQuantity < minimumOrderQuantity) {
      setError(
        `Available quantity (${availableQuantity} ${unit}) cannot be less than minimum order quantity (${minimumOrderQuantity} ${unit}).`,
      );
      return;
    }
    if (sellerAskingPricePerUnit <= 0) {
      setError('Asking price must be greater than zero.');
      return;
    }
    if (unit === 'Other' && !customUnit.trim()) {
      setError('Please enter your custom unit.');
      return;
    }
    if (
      !packingValid ||
      !packingLinks.length ||
      packingLinks.filter((p) => p.isDefault).length !== 1
    ) {
      setError(
        'Attach at least one current matching-unit packing profile and choose one default before publishing.',
      );
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const selectedReference = taxonomy.find(
        (row) =>
          row.category_name === category &&
          row.subcategory_name === subcategory &&
          row.name === commodity,
      );
      const selectedCategory = taxonomy.find(
        (row) => row.category_name === category,
      );
      const dto: CreateListingDto = {
        unitsPerPack: salePack.trim()
          ? Number(declaredPack(salePack.trim()))
          : undefined,
        title,
        commodity: commodity === 'Other' ? customCommodity.trim() : commodity,
        commodityId: selectedReference?.id,
        categoryId:
          category === 'Other'
            ? undefined
            : (selectedReference?.category_id ?? selectedCategory?.category_id),
        subcategoryName:
          selectedReference?.subcategory_name ??
          (subcategory === 'Other' ? customSubcategory.trim() : subcategory),
        customCategoryName:
          category === 'Other' ? customCategory.trim() : undefined,
        customCommodityName:
          commodity === 'Other' ? customCommodity.trim() : undefined,
        variety: variety || undefined,
        grade: grade || undefined,
        originLocation: originLocation.trim(),
        originCity: originCity.trim(),
        originPin,
        unit: unit === 'Other' ? customUnit.trim() : unit,
        availableQuantity,
        minimumOrderQuantity,
        sellerAskingPricePerUnit,
        packagingType,
        packingProfiles: packingLinks,
      };

      const created = await listingService.createListing(dto, effectiveBizId);
      if (created.status === 'draft') {
        setSuccess(
          'Listing saved as draft. Review its requirements before publishing.',
        );
      } else if (created.status === 'active') {
        setSuccess(
          'Commodity listing published successfully to the wholesale marketplace!',
        );
      } else {
        setSuccess(
          'Listing created. Check its current status in your listings.',
        );
      }
      onListingCreated();
      setTimeout(() => {
        setOpen(false);
        setSuccess(null);
        setTitle('');
      }, 2000);
    } catch (err: any) {
      setError(err?.message || 'Failed to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="shadow-stamp h-10 text-xs font-bold sm:text-sm">
            <Plus className="mr-1.5 h-4 w-4" />
            Create New Listing
          </Button>
        )}
      </DialogTrigger>

      <DialogContent
        onEscapeKeyDown={(event) => {
          const active = document.activeElement;
          if (
            active?.getAttribute('role') === 'combobox' &&
            active.getAttribute('aria-expanded') === 'true'
          )
            event.preventDefault();
        }}
        className="max-h-[90vh] max-w-xl overflow-y-auto border border-[#165B33] bg-[#F6F9F7] p-6"
      >
        <DialogHeader>
          <DialogTitle className="font-space flex items-center justify-between text-lg font-bold text-[#112218]">
            <span className="flex items-center gap-2">
              <Package className="h-5 w-5 text-[#165B33]" />
              Publish Commodity Listing
            </span>
            <Badge
              variant={isEntitled ? 'outline' : 'destructive'}
              className="font-mono text-[10px]"
            >
              {isEntitled ? 'Entitlement Active' : 'Subscription Required'}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {!effectiveBizId && (
          <Alert
            variant="destructive"
            className="border border-[#EF4444] bg-[#FEF2F2]"
          >
            <AlertCircle className="h-4 w-4 text-[#EF4444]" />
            <div className="w-full">
              <AlertTitle className="font-mono text-xs font-bold text-[#991B1B] uppercase">
                Merchant Onboarding Required
              </AlertTitle>
              <AlertDescription className="mt-1 flex items-center justify-between text-xs text-[#7F1D1D]">
                <span>
                  You must complete your business onboarding before publishing
                  lots.
                </span>
                <Link
                  href="/onboarding"
                  className="ml-2 shrink-0 font-bold text-[#991B1B] underline hover:text-[#7F1D1D]"
                >
                  Go to Onboarding &rarr;
                </Link>
              </AlertDescription>
            </div>
          </Alert>
        )}

        {!isEntitled && (
          <Alert
            variant="warning"
            className="border border-[#D97706] bg-[#FFFBEB]"
          >
            <ShieldAlert className="h-4 w-4 text-[#D97706]" />
            <div>
              <AlertTitle className="font-mono text-xs font-bold text-[#B45309] uppercase">
                {subscription.status === 'none'
                  ? 'Subscription Required to Publish'
                  : 'Publication Blocked: Inactive Subscription'}
              </AlertTitle>
              <AlertDescription className="text-xs text-[#475D50]">
                {subscription.status === 'none'
                  ? 'Active subscription required. Choose a plan to publish lots.'
                  : 'Your subscription entitlement is currently inactive or expired. Activate or renew your plan to publish new lots to the marketplace.'}
              </AlertDescription>
            </div>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs font-bold uppercase">
              Validation Error
            </AlertTitle>
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert
            variant="success"
            className="border border-[#15803D] bg-[#F4F9F4]"
          >
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            <AlertDescription className="text-xs text-[#112218]">
              {success}
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {taxonomyQuery.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Could not load the product catalogue. Retry before creating a
                listing.
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void taxonomyQuery.refetch()}
                >
                  Retry product catalogue
                </Button>
              </AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Category
              </label>
              <SearchableSelect
                disabled={taxonomyQuery.isPending || taxonomyQuery.isError}
                options={categoryOptions}
                value={category}
                onChange={(value) => {
                  setCategory(value);
                  setCustomCategory('');
                  setSubcategory('');
                  setCustomSubcategory('');
                  setCommodity('');
                  setCustomCommodity('');
                }}
                placeholder="Select category"
                inputClassName="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
              />
              {category === 'Other' && (
                <Input
                  type="text"
                  aria-label="Custom category"
                  placeholder="Enter category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  minLength={2}
                  maxLength={120}
                  className="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
                  required
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Subcategory
              </label>
              <SearchableSelect
                key={`sub:${category}`}
                disabled={
                  !category || taxonomyQuery.isPending || taxonomyQuery.isError
                }
                options={subcategoryOptions}
                value={subcategory}
                onChange={(value) => {
                  setSubcategory(value);
                  setCustomSubcategory('');
                  setCommodity('');
                  setCustomCommodity('');
                }}
                placeholder="Select subcategory"
                inputClassName="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
              />
              {subcategory === 'Other' && (
                <Input
                  type="text"
                  aria-label="Custom subcategory"
                  placeholder="Enter subcategory"
                  value={customSubcategory}
                  onChange={(e) => setCustomSubcategory(e.target.value)}
                  minLength={2}
                  maxLength={120}
                  className="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
                  required
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Product type
              </label>
              <SearchableSelect
                key={`product:${category}:${subcategory}`}
                disabled={
                  !subcategory ||
                  taxonomyQuery.isPending ||
                  taxonomyQuery.isError
                }
                options={commodityOptions}
                value={commodity}
                onChange={(value) => {
                  setCommodity(value);
                  setCustomCommodity('');
                }}
                placeholder="Select product type"
                inputClassName="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
              />
              {commodity === 'Other' && (
                <Input
                  type="text"
                  aria-label="Custom product type"
                  placeholder="Enter product type"
                  value={customCommodity}
                  onChange={(e) => setCustomCommodity(e.target.value)}
                  minLength={2}
                  maxLength={160}
                  className="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
                  required
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Standardized Unit
              </label>
              <SearchableSelect
                options={CONNECTED_LISTING_UNITS}
                value={unit}
                onChange={(u) => {
                  setUnit(u);
                  if (u !== 'Other') {
                    setCustomUnit('');
                  }
                }}
                placeholder="Select unit"
                inputClassName="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
              />
              {unit === 'Other' && (
                <Input
                  type="text"
                  placeholder="Enter your custom unit"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="h-9 border-[#D7E4DC] bg-white font-mono text-xs"
                  required
                />
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="listing-title"
              className="block font-mono text-xs font-bold text-[#475D50] uppercase"
            >
              Listing Title
            </label>
            <Input
              type="text"
              placeholder="e.g. Swarna Grade-A Raw Paddy Lot"
              id="listing-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border-[#D7E4DC] text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="listing-variety"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Variety / Specimen
              </label>
              <Input
                type="text"
                placeholder="e.g. Swarna Sub-1"
                id="listing-variety"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                className="border-[#D7E4DC] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="listing-grade"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Quality Grade
              </label>
              <Input
                type="text"
                placeholder="e.g. Commercial Grade 1"
                id="listing-grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="border-[#D7E4DC] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="listing-availableQuantity"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Available Stock ({unit})
              </label>
              <Input
                type="number"
                min={1}
                id="listing-availableQuantity"
                value={availableQuantity}
                onChange={(e) => setAvailableQuantity(Number(e.target.value))}
                className="border-[#D7E4DC] font-mono text-xs"
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="listing-minimumOrderQuantity"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Minimum Order Quantity ({unit})
              </label>
              <Input
                type="number"
                min={1}
                id="listing-minimumOrderQuantity"
                value={minimumOrderQuantity}
                onChange={(e) =>
                  setMinimumOrderQuantity(Number(e.target.value))
                }
                className="border-[#D7E4DC] font-mono text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="listing-sellerAskingPricePerUnit"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Asking Price (₹ per {unit})
              </label>
              <Input
                type="number"
                min={1}
                id="listing-sellerAskingPricePerUnit"
                value={sellerAskingPricePerUnit}
                onChange={(e) =>
                  setSellerAskingPricePerUnit(Number(e.target.value))
                }
                className="border-[#D7E4DC] font-mono text-xs font-bold text-[#112218]"
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="listing-packagingType"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Packaging Type
              </label>
              <Input
                type="text"
                placeholder="e.g. 50kg Jute Gunny Bags"
                id="listing-packagingType"
                value={packagingType}
                onChange={(e) => setPackagingType(e.target.value)}
                className="border-[#D7E4DC] text-xs"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="listing-sale-pack">
              Sale units per declared pack (optional)
            </label>
            <Input
              id="listing-sale-pack"
              value={salePack}
              inputMode="decimal"
              onChange={(e) =>
                setSalePackDraft({
                  scope: salePackScope,
                  value: e.target.value,
                })
              }
              placeholder="Leave blank if undeclared"
            />
            <p className="text-xs">
              One declared pack contains this many of the selected sale unit.
              This is independent of measured packing profiles; no package
              weight is inferred.
            </p>
          </div>
          <ListingPackingFields
            key={packingScope}
            businessId={effectiveBizId}
            unit={packingUnit}
            value={packingLinks}
            onChange={(links) => setPacking({ scope: packingScope, links })}
            onValidityChange={setPackingValid}
            disabled={submitting}
          />

          <div className="space-y-1">
            <div className="mb-3 space-y-1">
              <label
                htmlFor="listing-origin-city"
                className="block font-mono text-xs font-bold text-[#475D50] uppercase"
              >
                Pickup City
              </label>
              <Input
                id="listing-origin-city"
                type="text"
                placeholder="e.g. Bargarh"
                value={originCity}
                onChange={(e) => {
                  setOriginCity(e.target.value);
                  setOriginPin(undefined);
                }}
                className="border-[#D7E4DC] text-xs"
                minLength={2}
                maxLength={100}
                required
              />
            </div>
            <label
              htmlFor="listing-origin-name"
              className="block font-mono text-xs font-bold text-[#475D50] uppercase"
            >
              Pickup Location Name
            </label>
            <Input
              id="listing-origin-name"
              type="text"
              placeholder="e.g. Bargarh Mandi Yard"
              value={originLocation}
              onChange={(e) => {
                setOriginLocation(e.target.value);
                setOriginPin(undefined);
              }}
              className="border-[#D7E4DC] text-xs"
              required
            />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="flex items-center gap-1.5 font-mono text-xs text-[#165B33] hover:text-[#104426]"
            >
              <Eye className="h-3.5 w-3.5" />
              {showPreview
                ? 'Hide Marketplace Card Preview'
                : 'Show Marketplace Card Preview'}
            </button>

            {showPreview && (
              <div className="mt-2 space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs">
                <span className="block text-[10px] font-bold text-[#526A5B] uppercase">
                  Buyer Card Preview
                </span>
                <div className="text-sm font-bold text-[#112218]">
                  {title || 'Untitled Commodity Lot'}
                </div>
                <div className="text-[#475D50]">
                  {commodity === 'Other' ? customCommodity : commodity}{' '}
                  {variety ? `• ${variety}` : ''} • {originLocation}
                  {originCity ? `, ${originCity}` : ''}
                </div>
                <div className="flex justify-between border-t border-[#D7E4DC] pt-1">
                  <span>
                    Available: {availableQuantity}{' '}
                    {unit === 'Other' ? customUnit.trim() || 'Other' : unit}{' '}
                    (MOQ: {minimumOrderQuantity}{' '}
                    {unit === 'Other' ? customUnit.trim() || 'Other' : unit})
                  </span>
                  <span className="font-bold text-[#104426]">
                    ₹{sellerAskingPricePerUnit.toLocaleString()} /{' '}
                    {unit === 'Other' ? customUnit.trim() || 'Other' : unit}
                  </span>
                </div>
              </div>
            )}
          </div>

          <OperationalPin
            city={originCity}
            address={originLocation}
            kind="PICKUP_GATE"
            value={originPin}
            onChange={setOriginPin}
            onAddressChange={(gate) => {
              setOriginCity(gate.city);
              setOriginLocation(gate.address);
              setOriginPin(gate.pin);
            }}
          />
          <div className="flex gap-2 pt-2">
            <Button
              type="submit"
              className="shadow-stamp flex-1 font-bold"
              disabled={
                submitting ||
                !isEntitled ||
                taxonomyQuery.isPending ||
                taxonomyQuery.isError
              }
            >
              {submitting ? 'Publishing Lot...' : 'Publish to Marketplace'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
