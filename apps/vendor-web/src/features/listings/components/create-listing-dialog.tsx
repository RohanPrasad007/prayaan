'use client';
import {
  OperationalPin,
  type ConfirmedPin,
} from '@/features/locations/operational-pin';

import React, { useEffect, useRef, useState } from 'react';
import { SearchableSelect } from './searchable-taxonomy-select';
import { declaredPack } from '@/lib/sale-units';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { Plus, Package, CheckCircle2, AlertCircle } from 'lucide-react';

import { VendorSubscription } from '@/types/subscription';
import { listingService } from '@/services';
import { CreateListingDto } from '@/types/service-contracts';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { isValidUuid } from '@/lib/api-client';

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
import { rupeesToMinor } from '@/lib/money-adapter';
import { vtFetch } from '@/lib/api-client';
import { packingLibraryKey } from '@/features/packing/listing-packing-fields';
import type { VendorPackingProfile } from '@vt/api-contract';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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

function ScopedCreateListingDialog({
  subscription,
  onListingCreated,
  trigger,
}: CreateListingDialogProps) {
  const workflowText = useWorkflowPresentation();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { activeBusinessId, currentUser } = useWorkspace();
  const { user } = useAuth();
  const effectiveBizId =
    (activeBusinessId && isValidUuid(activeBusinessId)
      ? activeBusinessId
      : '') ||
    (user?.business?.id && isValidUuid(user.business.id)
      ? user.business.id
      : '');

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [createdId, setCreatedId] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const lock = useRef(false);
  const alive = useRef(true);
  const region = useRef<HTMLFormElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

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
  const [originLocation, setOriginLocation] = useState('');
  const [originPin, setOriginPin] = useState<ConfirmedPin>();
  const [originCity, setOriginCity] = useState('');
  const [unit, setUnit] = useState<string>('');
  const [customUnit, setCustomUnit] = useState('');
  const [availableQuantity, setAvailableQuantity] = useState('');
  const [minimumOrderQuantity, setMinimumOrderQuantity] = useState('');
  const [sellerAskingPricePerUnit, setSellerAskingPricePerUnit] = useState('');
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

  const steps = ['Product', 'Price & stock', 'Packing', 'Pickup', 'Review'];
  const library = useQuery({
    queryKey: packingLibraryKey(effectiveBizId),
    queryFn: async () =>
      (
        await vtFetch<readonly VendorPackingProfile[]>(
          '/api/v1/packing/profiles',
          { params: { businessId: effectiveBizId } },
        )
      ).data,
    enabled: false,
  });
  const defaultLink = packingLinks.find((link) => link.isDefault);
  const selectedProfile = library.data?.find(
    (profile) =>
      profile.id === defaultLink?.profileId &&
      profile.current_version === defaultLink.profileVersion,
  );
  const dirty = Boolean(
    title ||
    category ||
    unit ||
    availableQuantity ||
    originPin ||
    packingLinks.length,
  );
  const reset = () => {
    setCommodity('');
    setCustomCommodity('');
    setCategory('');
    setCustomCategory('');
    setSubcategory('');
    setCustomSubcategory('');
    setTitle('');
    setVariety('');
    setOriginLocation('');
    setOriginCity('');
    setOriginPin(undefined);
    setUnit('');
    setCustomUnit('');
    setAvailableQuantity('');
    setMinimumOrderQuantity('');
    setSellerAskingPricePerUnit('');
    setPackagingType('');
    setSalePackDraft(undefined);
    setPacking(undefined);
    setPackingValid(false);
    setErrors({});
    setError(null);
    setSuccess(null);
    setCreatedId('');
    setUncertain(false);
    setStep(0);
    setFurthest(0);
    setDiscarding(false);
    setGeneration((v) => v + 1);
  };
  const close = (next: boolean) => {
    if (lock.current) return;
    if (next) {
      setOpen(true);
      return;
    }
    if (dirty && !success && !uncertain) {
      setDiscarding(true);
      return;
    }
    setOpen(false);
  };
  const validate = (part: number) => {
    const issues: Record<string, string> = {};
    if (part === 0) {
      if (
        !category ||
        (category === 'Other' &&
          (customCategory.trim().length < 2 ||
            customCategory.trim().length > 120))
      )
        issues.category = 'Select a category or enter 2–120 characters.';
      if (
        !subcategory ||
        (subcategory === 'Other' &&
          (customSubcategory.trim().length < 2 ||
            customSubcategory.trim().length > 120))
      )
        issues.subcategory = 'Select a subcategory or enter 2–120 characters.';
      if (
        !commodity ||
        (commodity === 'Other' &&
          (customCommodity.trim().length < 2 ||
            customCommodity.trim().length > 160))
      )
        issues.commodity = 'Select a product or enter 2–160 characters.';
      if (title.trim().length < 2 || title.trim().length > 180)
        issues.title = 'Enter a listing title of 2–180 characters.';
    }
    if (part === 1) {
      if (!CONNECTED_LISTING_UNITS.includes(unit))
        issues.unit = 'Choose the unit your Buyer pays for.';
      const quantity = Number(availableQuantity),
        minimum = Number(minimumOrderQuantity);
      if (
        !availableQuantity ||
        !Number.isFinite(quantity) ||
        quantity < 0 ||
        !/^\d+(?:\.\d{1,4})?$/.test(availableQuantity)
      )
        issues.availableQuantity =
          'Enter non-negative stock with at most four decimal places.';
      if (
        !minimumOrderQuantity ||
        !Number.isFinite(minimum) ||
        minimum <= 0 ||
        !/^\d+(?:\.\d{1,4})?$/.test(minimumOrderQuantity)
      )
        issues.minimumOrderQuantity =
          'Enter a positive minimum order with at most four decimal places.';
      else if (quantity < minimum)
        issues.availableQuantity =
          'Stock must cover at least one minimum order.';
      try {
        if (rupeesToMinor(sellerAskingPricePerUnit) <= 0) throw Error();
      } catch {
        issues.price =
          'Enter a positive rupee price with at most two decimal places.';
      }
    }
    if (part === 2) {
      if (
        !packingValid ||
        !packingLinks.length ||
        packingLinks.filter((p) => p.isDefault).length !== 1
      )
        issues.packing =
          'Attach at least one current matching-unit packing profile and choose one default before publishing.';
      try {
        declaredPack(salePack.trim());
      } catch {
        issues.salePack =
          'Enter positive sale units with at most four decimal places, or leave blank.';
      }
    }
    if (
      part === 3 &&
      (!originPin ||
        originCity.trim().length < 2 ||
        originCity.trim().length > 100 ||
        originLocation.trim().length < 2 ||
        originLocation.trim().length > 180)
    )
      issues.pickup =
        'Choose and confirm a pickup gate. Its city must be 2–100 characters and location name 2–180 characters.';
    return issues;
  };
  const go = (next: number) => {
    setStep(next);
    setFurthest((value) => Math.max(value, next));
    setErrors({});
    setError(null);
    setTimeout(() => {
      const dialog = region.current?.closest<HTMLElement>('[role="dialog"]');
      if (dialog) dialog.scrollTop = 0;
      region.current
        ?.querySelector<HTMLElement>(
          'section:not([hidden]) [data-step-heading]',
        )
        ?.focus({ preventScroll: true });
    }, 0);
  };
  const reject = (part: number, issues: Record<string, string>) => {
    setStep(part);
    setErrors(issues);
    setTimeout(() => {
      const key = Object.keys(issues)[0];
      const labels: Record<string, string> = {
        category: 'Select category',
        subcategory: 'Select subcategory',
        commodity: 'Select product type',
        unit: 'Select unit',
      };
      const ids: Record<string, string> = {
        title: 'listing-title',
        availableQuantity: 'listing-availableQuantity',
        minimumOrderQuantity: 'listing-minimumOrderQuantity',
        price: 'listing-price',
        salePack: 'listing-sale-pack',
      };
      const field = ids[key]
        ? document.getElementById(ids[key])
        : labels[key]
          ? region.current?.querySelector<HTMLElement>(
              `[aria-label="${labels[key]}"]`,
            )
          : region.current?.querySelector<HTMLElement>(
              'section:not([hidden]) [data-step-heading]',
            );
      field?.focus();
    }, 0);
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current || uncertain || success) return;
    if (step < 4) {
      const issues = validate(step);
      if (Object.keys(issues).length) reject(step, issues);
      else go(step + 1);
      return;
    }
    for (let part = 0; part < 4; part++) {
      const issues = validate(part);
      if (Object.keys(issues).length) {
        reject(part, issues);
        return;
      }
    }
    if (
      !effectiveBizId ||
      !isEntitled ||
      taxonomyQuery.isPending ||
      taxonomyQuery.isError
    ) {
      setError(
        'A selected Seller business, active subscription and loaded product catalogue are required.',
      );
      return;
    }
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
      title: title.trim(),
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
      unit,
      availableQuantity: Number(availableQuantity),
      minimumOrderQuantity: Number(minimumOrderQuantity),
      sellerAskingPricePerUnit: Number(sellerAskingPricePerUnit),
      packagingType,
      unitsPerPack: salePack.trim()
        ? Number(declaredPack(salePack.trim()))
        : undefined,
      packingProfiles: packingLinks,
      originCity: originCity.trim(),
      originLocation: originLocation.trim(),
      originPin,
    };
    lock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const created = await listingService.createListing(dto, effectiveBizId);
      if (!alive.current) return;
      if (
        !created?.id ||
        created.sellerId !== effectiveBizId ||
        created.title !== dto.title ||
        created.unit !== packingUnit ||
        created.availableQuantity !== dto.availableQuantity ||
        created.minimumOrderQuantity !== dto.minimumOrderQuantity ||
        created.sellerAskingPricePerUnit !== dto.sellerAskingPricePerUnit
      )
        throw Error(
          'The listing response could not be confirmed for this Seller.',
        );
      setCreatedId(created.id);
      setSuccess(
        created.status === 'draft'
          ? `Listing saved as draft. ${created.publicationNotice || 'Review its requirements before publishing.'}`
          : created.status === 'active'
            ? 'Your listing is published.'
            : 'Listing created. Check its current status in My listings.',
      );
      onListingCreated();
    } catch (reason) {
      if (!alive.current) return;
      const status = (reason as { status?: number })?.status;
      // The create endpoint has no idempotency contract. Do not repeat an ambiguous POST.
      if (!status || status >= 500) setUncertain(true);
      setError(
        reason instanceof Error
          ? reason.message
          : 'Could not confirm creation.',
      );
    } finally {
      lock.current = false;
      if (alive.current) setSubmitting(false);
    }
  };
  const issue = (key: string) =>
    errors[key] ? (
      <p id={`error-${key}`} className="text-sm text-destructive">
        {workflowError(errors[key])}
      </p>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        {trigger || (
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            {vt('m575835292a87')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        aria-describedby="create-listing-description"
        className="max-h-[95dvh] w-[calc(100vw-1rem)] max-w-4xl grid-cols-1 overflow-y-auto bg-[#F6F9F7] p-4 sm:p-8 [&>*]:min-w-0"
        onEscapeKeyDown={(event) => {
          if (
            document.activeElement?.getAttribute('aria-expanded') === 'true' ||
            submitting
          )
            event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-2xl">
            {vt('m9a697d39c1f4')}
          </DialogTitle>
          <p
            id="create-listing-description"
            className="text-sm text-muted-foreground"
          >
            {currentUser?.companyName || vt('mdd1f005faf3f')}{' '}
            {vt('m3eec841844f8')}
          </p>
        </DialogHeader>
        {discarding && (
          <section
            aria-label={vt('m40cc0962de90')}
            className="space-y-4 rounded-xl border bg-white p-5"
          >
            <h2 className="text-lg font-semibold">{vt('m486239dfd2c4')}</h2>
            <p>{vt('mb26eb94b0b87')}</p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setDiscarding(false)}>
                {vt('me76fd2add010')}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  reset();
                  setOpen(false);
                }}
              >
                {vt('mbcf41b52e902')}
              </Button>
            </div>
          </section>
        )}
        <div hidden={discarding}>
          {success ? (
            <section
              aria-label={vt('m6943109f8f3d')}
              className="space-y-5 rounded-xl border bg-white p-6"
            >
              <CheckCircle2 className="h-10 w-10 text-green-700" />
              <h2 className="text-xl font-semibold" role="status">
                {success}
              </h2>
              <p>
                {title} {vt('m552bd49463b4')} {packingUnit}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link href={`/catalogue/${createdId}`}>
                    {vt('m9d24337a3472')}
                  </Link>
                </Button>
                <Button variant="outline" onClick={reset}>
                  {vt('ma2795bb4d347')}
                </Button>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  {vt('m11a6767d5674')}
                </Button>
              </div>
            </section>
          ) : (
            <>
              <ol
                aria-label={vt('maa5fa79267f2')}
                className="grid grid-cols-5 gap-1 sm:gap-3"
              >
                {steps.map((name, index) => (
                  <li key={name}>
                    <button
                      type="button"
                      disabled={index > furthest || submitting || uncertain}
                      aria-current={index === step ? 'step' : undefined}
                      onClick={() => go(index)}
                      className={`min-h-14 w-full rounded-lg border px-1 py-2 text-center text-xs sm:text-sm ${index === step ? 'border-green-800 bg-green-800 text-white' : 'bg-white text-muted-foreground'}`}
                    >
                      <span className="block font-semibold">{index + 1}</span>
                      {workflowText(name)}
                    </button>
                  </li>
                ))}
              </ol>
              {!effectiveBizId && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {vt('mce195edee8e9')}{' '}
                    <Link href="/onboarding" className="underline">
                      {vt('m010620366511')}
                    </Link>
                  </AlertDescription>
                </Alert>
              )}
              {!isEntitled && (
                <Alert variant="warning">
                  <AlertDescription>
                    {vt('m773f02d95b02')}{' '}
                    <Link className="underline" href="/subscription">
                      {vt('m2db1ec68a9a7')}
                    </Link>
                  </AlertDescription>
                </Alert>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{workflowError(error)}</AlertDescription>
                </Alert>
              )}
              {uncertain && (
                <Alert variant="warning">
                  <AlertTitle>{vt('m428b0be05cf2')}</AlertTitle>
                  <AlertDescription>
                    {vt('m153dcd1a8769')}{' '}
                    <Link href="/listings" className="underline">
                      {vt('m32ab6079f813')}
                    </Link>
                  </AlertDescription>
                </Alert>
              )}
              <form
                noValidate
                onSubmit={submit}
                className="space-y-5"
                ref={region}
              >
                <fieldset
                  disabled={submitting || uncertain}
                  className="min-w-0 space-y-5"
                >
                  <section
                    hidden={step !== 0}
                    className="space-y-5"
                    aria-label={vt('m36ed3d4f194f')}
                  >
                    <h2
                      data-step-heading
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      {vt('mfc1dd6d9664f')}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {vt('m7e5de4810903')}
                    </p>
                    {taxonomyQuery.isError && (
                      <Alert variant="destructive">
                        <AlertDescription>
                          {vt('m08da18915717')}{' '}
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void taxonomyQuery.refetch()}
                          >
                            {vt('mea78d75d28f8')}
                          </Button>
                        </AlertDescription>
                      </Alert>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-[#475D50]">
                          {vt('m292c06f0045a')}
                        </label>
                        <SearchableSelect
                          translateOptions
                          disabled={
                            taxonomyQuery.isPending || taxonomyQuery.isError
                          }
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
                          placeholder={vt('me26788c57413')}
                          invalid={Boolean(errors.category)}
                          errorId={
                            errors.category ? 'error-category' : undefined
                          }
                          inputClassName="h-11 border-[#D7E4DC] bg-white text-sm"
                        />
                        {issue('category')}
                        {category === 'Other' && (
                          <Input
                            type="text"
                            aria-label={vt('m315f56966d44')}
                            placeholder={vt('ma2414e7a032a')}
                            value={customCategory}
                            onChange={(e) => setCustomCategory(e.target.value)}
                            minLength={2}
                            maxLength={120}
                            className="h-11 border-[#D7E4DC] bg-white text-sm"
                            required
                          />
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-[#475D50]">
                          {vt('mf44f9a8ccdcf')}
                        </label>
                        <SearchableSelect
                          translateOptions
                          key={`sub:${category}`}
                          disabled={
                            !category ||
                            taxonomyQuery.isPending ||
                            taxonomyQuery.isError
                          }
                          options={subcategoryOptions}
                          value={subcategory}
                          onChange={(value) => {
                            setSubcategory(value);
                            setCustomSubcategory('');
                            setCommodity('');
                            setCustomCommodity('');
                          }}
                          placeholder={vt('m1a6330bc407d')}
                          invalid={Boolean(errors.subcategory)}
                          errorId={
                            errors.subcategory ? 'error-subcategory' : undefined
                          }
                          inputClassName="h-11 border-[#D7E4DC] bg-white text-sm"
                        />
                        {issue('subcategory')}
                        {subcategory === 'Other' && (
                          <Input
                            type="text"
                            aria-label={vt('m40bcc27c05d7')}
                            placeholder={vt('m0bdfb37c7095')}
                            value={customSubcategory}
                            onChange={(e) =>
                              setCustomSubcategory(e.target.value)
                            }
                            minLength={2}
                            maxLength={120}
                            className="h-11 border-[#D7E4DC] bg-white text-sm"
                            required
                          />
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-[#475D50]">
                          {vt('m6fee4ea29a07')}
                        </label>
                        <SearchableSelect
                          translateOptions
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
                          placeholder={vt('m1cb14b6282ed')}
                          invalid={Boolean(errors.commodity)}
                          errorId={
                            errors.commodity ? 'error-commodity' : undefined
                          }
                          inputClassName="h-11 border-[#D7E4DC] bg-white text-sm"
                        />
                        {issue('commodity')}
                        {commodity === 'Other' && (
                          <Input
                            type="text"
                            aria-label={vt('m80d17d250ccb')}
                            placeholder={vt('mec91ab5ec715')}
                            value={customCommodity}
                            onChange={(e) => setCustomCommodity(e.target.value)}
                            minLength={2}
                            maxLength={160}
                            className="h-11 border-[#D7E4DC] bg-white text-sm"
                            required
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="listing-title"
                        className="block text-sm font-semibold text-[#475D50]"
                      >
                        {vt('mcadf89aa70e6')}
                      </label>
                      <Input
                        type="text"
                        placeholder={vt('m34efd546aa82')}
                        id="listing-title"
                        maxLength={180}
                        aria-invalid={Boolean(errors.title)}
                        aria-describedby={
                          errors.title ? 'error-title' : undefined
                        }
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="border-[#D7E4DC] text-xs"
                        required
                      />
                      {issue('title')}
                    </div>

                    <details className="rounded-lg border bg-white p-4">
                      <summary className="cursor-pointer font-medium">
                        {vt('m081433400387')}
                      </summary>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <CreateField
                          label={vt('m1bd078539e90')}
                          id="listing-variety"
                          value={variety}
                          onChange={setVariety}
                        />
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground">
                        {vt('m3d7d8013c9fc')}
                      </p>
                    </details>
                  </section>
                  <section
                    hidden={step !== 1}
                    className="space-y-5"
                    aria-label={vt('m19fb3a5681b3')}
                  >
                    <h2
                      data-step-heading
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      {vt('m7c614be0cfcf')}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {vt('mfb24c0d129fc')}
                    </p>
                    <div className="space-y-1">
                      <label className="block text-sm font-semibold text-[#475D50]">
                        {vt('mae5147fa1981')}
                      </label>
                      <SearchableSelect
                        translateOptions
                        options={CONNECTED_LISTING_UNITS}
                        value={unit}
                        onChange={(u) => {
                          setUnit(u);
                          if (u !== 'Other') {
                            setCustomUnit('');
                          }
                        }}
                        placeholder={vt('ma8dd0beccaa6')}
                        invalid={Boolean(errors.unit)}
                        errorId={errors.unit ? 'error-unit' : undefined}
                        inputClassName="h-11 border-[#D7E4DC] bg-white text-sm"
                      />
                      {unit === 'Other' && (
                        <Input
                          type="text"
                          placeholder={vt('m6c585d7dd10a')}
                          value={customUnit}
                          onChange={(e) => setCustomUnit(e.target.value)}
                          className="h-11 border-[#D7E4DC] bg-white text-sm"
                          required
                        />
                      )}
                    </div>

                    {issue('unit')}
                    {unit && (
                      <p className="rounded-lg bg-green-50 p-3 font-medium">
                        {vt('m928a5282613b')} {packingUnit}
                        {vt('mf0e0173054fe')} {packingUnit}.
                      </p>
                    )}
                    <div className="grid gap-5 sm:grid-cols-2">
                      <CreateField
                        label={vt('me995fc315f8f', {
                          v0: packingUnit || vt('mdff4442c0e76'),
                        })}
                        id="listing-price"
                        value={sellerAskingPricePerUnit}
                        onChange={setSellerAskingPricePerUnit}
                        error={errors.price}
                        type="number"
                        step="0.01"
                      />
                      <CreateField
                        label={vt('m01279d986787', {
                          v0: packingUnit || vt('mca4994af0bf9'),
                        })}
                        id="listing-availableQuantity"
                        value={availableQuantity}
                        onChange={setAvailableQuantity}
                        error={errors.availableQuantity}
                        type="number"
                        step="0.0001"
                      />
                      <CreateField
                        label={vt('m0a12db60dd9b', {
                          v0: packingUnit || vt('mca4994af0bf9'),
                        })}
                        id="listing-minimumOrderQuantity"
                        value={minimumOrderQuantity}
                        onChange={setMinimumOrderQuantity}
                        error={errors.minimumOrderQuantity}
                        type="number"
                        step="0.0001"
                      />
                    </div>
                  </section>
                  <section
                    hidden={step !== 2}
                    className="space-y-5"
                    aria-label={vt('m5f4f2cdc3f09')}
                  >
                    <h2
                      data-step-heading
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      {vt('m334acb9c334a')}
                    </h2>
                    <p className="rounded-lg bg-green-50 p-4 text-sm">
                      {vt('m928a5282613b')}{' '}
                      <strong>{packingUnit || vt('m464a1719383b')}</strong>
                      {vt('m7c3d9b4b21af')}
                    </p>
                    <div className="flex items-center gap-4 rounded-lg border bg-white p-4">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 120 90"
                        className="h-20 w-28 shrink-0"
                      >
                        <path
                          d="M20 30 60 10 100 30 100 65 60 85 20 65Z M20 30 60 50 100 30 M60 50V85"
                          fill="#e8f3ec"
                          stroke="#165b33"
                          strokeWidth="2"
                        />
                        <text x="15" y="84" fontSize="11">
                          L
                        </text>
                        <text x="100" y="80" fontSize="11">
                          W
                        </text>
                        <text x="105" y="48" fontSize="11">
                          H
                        </text>
                      </svg>
                      <p className="text-sm">{vt('m8e1085edb948')}</p>
                    </div>
                    {issue('packing')}
                    <ListingPackingFields
                      key={`${generation}:${packingScope}`}
                      businessId={effectiveBizId}
                      unit={packingUnit}
                      value={packingLinks}
                      onChange={(links) =>
                        setPacking({ scope: packingScope, links })
                      }
                      onValidityChange={setPackingValid}
                      disabled={submitting || uncertain}
                    />
                    <details className="rounded-lg border bg-white p-4">
                      <summary className="cursor-pointer font-medium">
                        {vt('mf3966ec5b7e8')}
                      </summary>
                      <div className="mt-4 space-y-4">
                        <CreateField
                          label={vt('md148b593d93c')}
                          id="listing-sale-pack"
                          value={salePack}
                          onChange={(value) =>
                            setSalePackDraft({ scope: salePackScope, value })
                          }
                          error={errors.salePack}
                        />
                        <p className="text-sm text-muted-foreground">
                          {vt('mb34b62c6cfcc')}
                        </p>
                        <CreateField
                          label={vt('m65cfcb1ccfaf')}
                          id="listing-packagingType"
                          value={packagingType}
                          onChange={setPackagingType}
                        />
                      </div>
                    </details>
                  </section>
                  <section
                    hidden={step !== 3}
                    className="space-y-5"
                    aria-label={vt('mc4516e458008')}
                  >
                    <h2
                      data-step-heading
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      {vt('m6e33c93dc3f6')}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {vt('m1ba50fb210ba')}
                    </p>
                    {issue('pickup')}
                    <OperationalPin
                      key={`gate:${generation}`}
                      businessId={effectiveBizId}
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
                    <p className="rounded-lg border bg-white p-4 text-sm">
                      {originPin
                        ? vt('mcf18690f9f8d', {
                            v0: originLocation,
                            v1: originCity,
                            v2: originPin.version,
                          })
                        : vt('m12fcfc5e9617')}
                    </p>
                  </section>
                  <section
                    hidden={step !== 4}
                    className="space-y-5"
                    aria-label={vt('mf8bb03804a09')}
                  >
                    <h2
                      data-step-heading
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      {vt('mab645d669a15')}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {vt('m6c9582d76c9b')}
                    </p>
                    <ReviewPart
                      title={vt('mfb9ef894175c')}
                      onEdit={() => go(0)}
                    >
                      <p className="font-semibold">{title}</p>
                      <p>
                        {category === 'Other' ? customCategory : category} →{' '}
                        {subcategory === 'Other'
                          ? customSubcategory
                          : subcategory}{' '}
                        → {commodity === 'Other' ? customCommodity : commodity}
                      </p>
                    </ReviewPart>
                    <ReviewPart
                      title={vt('m7c614be0cfcf')}
                      onEdit={() => go(1)}
                    >
                      <p>
                        ₹{sellerAskingPricePerUnit} {vt('mb427c3dec904')}{' '}
                        {packingUnit}
                      </p>
                      <p>
                        {vt('m72074a8a6836')} {availableQuantity} {packingUnit}{' '}
                        {vt('m3eae24f3011b')} {minimumOrderQuantity}{' '}
                        {packingUnit}
                      </p>
                    </ReviewPart>
                    <ReviewPart
                      title={vt('me14fc9d661dc')}
                      onEdit={() => go(2)}
                    >
                      {selectedProfile ? (
                        <>
                          <p>
                            {selectedProfile.name} {vt('m01ed56b70902')}{' '}
                            {defaultLink?.profileVersion}
                          </p>
                          <p>
                            {vt('m4da542b6b5d9')}{' '}
                            {String(
                              selectedProfile.package_type ??
                                vt('mb02009e44201'),
                            )}{' '}
                            {vt('mbeeb20fbd676')}{' '}
                            {selectedProfile.units_per_pack} {packingUnit}.
                          </p>
                          <p>
                            {String(
                              selectedProfile.length_mm ?? vt('mb02009e44201'),
                            )}{' '}
                            ×{' '}
                            {String(
                              selectedProfile.width_mm ?? vt('mb02009e44201'),
                            )}{' '}
                            ×{' '}
                            {String(
                              selectedProfile.height_mm ?? vt('mb02009e44201'),
                            )}{' '}
                            {vt('medbf5a92da32')}{' '}
                            {String(
                              selectedProfile.gross_weight_grams ??
                                vt('mb02009e44201'),
                            )}{' '}
                            {vt('m6b11d4a7f20c')}
                          </p>
                        </>
                      ) : (
                        <p>
                          {vt('ma8f841b9fce6')} {defaultLink?.profileId}{' '}
                          {vt('m01ed56b70902')} {defaultLink?.profileVersion}
                          {vt('mabf2497e5875')}
                        </p>
                      )}
                      <p>
                        {packingLinks.length} {vt('m45a0690da261')}{' '}
                        {salePack
                          ? vt('me4034e2d6c40', {
                              v0: salePack,
                              v1: packingUnit,
                            })
                          : vt('md3fcbe6548df')}
                      </p>
                    </ReviewPart>
                    <ReviewPart
                      title={vt('mb685076a6057')}
                      onEdit={() => go(3)}
                    >
                      <p>
                        {originLocation}, {originCity}
                      </p>
                      <p>
                        {vt('maefbc31ffdbe')} {originPin?.version}
                      </p>
                    </ReviewPart>
                  </section>
                </fieldset>
                {Object.keys(errors).length > 0 && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-destructive"
                  >
                    {vt('mad767e916ad1')}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => (step ? go(step - 1) : close(false))}
                    disabled={submitting}
                  >
                    {step ? vt('m76900f1bfd16') : vt('m19766ed6ccb2')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      submitting ||
                      uncertain ||
                      (step === 0 &&
                        (taxonomyQuery.isPending || taxonomyQuery.isError)) ||
                      (step === 4 &&
                        (!isEntitled ||
                          taxonomyQuery.isPending ||
                          taxonomyQuery.isError))
                    }
                  >
                    {submitting
                      ? vt('m6e98e622366d')
                      : step === 4
                        ? vt('m2cf7aa2bf7f7')
                        : vt('m3d07df71d917', {
                            v0: workflowText(steps[step + 1]),
                          })}
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateField({
  label,
  id,
  value,
  onChange,
  error,
  type = 'text',
  step,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  step?: string;
}) {
  const workflowError = useWorkflowError();

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        min={type === 'number' ? '0' : undefined}
        step={step}
        inputMode={type === 'number' ? 'decimal' : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-11 bg-white text-base"
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {workflowError(error)}
        </p>
      )}
    </div>
  );
}
function ReviewPart({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  const vt = useWorkflowMessages();

  return (
    <section className="rounded-xl border bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <Button type="button" variant="ghost" onClick={onEdit}>
          {vt('m464c4ffd019e')} {title.toLowerCase()}
        </Button>
      </div>
      <div className="space-y-2 text-sm break-words">{children}</div>
    </section>
  );
}

export function CreateListingDialog(props: CreateListingDialogProps) {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedCreateListingDialog
      key={`${status}:${user?.id ?? ''}:${activeBusinessId ?? user?.business?.id ?? ''}`}
      {...props}
    />
  );
}
