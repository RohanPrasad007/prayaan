'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import type { ReportVendorOrderDispute } from '@vt/api-contract';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { isValidUuid } from '@/lib/api-client';
import { orderService } from '@/services';
import { orderDisputeApiService } from '@/services/api/order-dispute-api.service';

const categories: {
  value: ReportVendorOrderDispute['category'];
  label: string;
}[] = [
  { value: 'QUALITY_MISMATCH', label: 'Quality mismatch' },
  { value: 'WEIGHT_SHORTAGE', label: 'Weight shortage' },
  { value: 'TRANSIT_DAMAGE', label: 'Transit damage' },
  { value: 'DELIVERY_DELAY', label: 'Delivery delay' },
  { value: 'MISSING_EVIDENCE', label: 'Missing evidence' },
  { value: 'OTHER', label: 'Other' },
];
const outcomes: {
  value: ReportVendorOrderDispute['desiredOutcome'];
  label: string;
}[] = [
  { value: 'INVESTIGATION', label: 'Investigation' },
  { value: 'REPLACEMENT', label: 'Replacement' },
  { value: 'PARTIAL_REFUND', label: 'Partial refund request' },
  { value: 'FREIGHT_ADJUSTMENT', label: 'Freight adjustment request' },
];

const issueFormSchema = z.object({
  orderId: z.uuid('Select an order.'),
  consignmentId: z.uuid('Select a consignment.'),
  category: z.enum([
    'QUALITY_MISMATCH',
    'WEIGHT_SHORTAGE',
    'TRANSIT_DAMAGE',
    'DELIVERY_DELAY',
    'MISSING_EVIDENCE',
    'OTHER',
  ]),
  desiredOutcome: z.enum([
    'INVESTIGATION',
    'REPLACEMENT',
    'PARTIAL_REFUND',
    'FREIGHT_ADJUSTMENT',
  ]),
  title: z.string().trim().min(3, 'Enter at least three characters.').max(160),
  description: z
    .string()
    .trim()
    .min(10, 'Enter at least ten characters.')
    .max(4000),
});
type IssueFormValues = z.infer<typeof issueFormSchema>;

export function ConnectedIssuesPage() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const queryClient = useQueryClient();
  const businessId = isValidUuid(activeBusinessId)
    ? activeBusinessId
    : isValidUuid(user?.business?.id)
      ? (user?.business?.id ?? '')
      : '';
  const key = vendorQueryKeys.disputes(user?.id ?? '', businessId);
  const disputes = useQuery({
    queryKey: key,
    queryFn: () => orderDisputeApiService.list(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
    refetchOnMount: 'always',
  });
  const [showReport, setShowReport] = useState(false);
  const orders = useQuery({
    queryKey: vendorQueryKeys.orders(user?.id ?? '', businessId),
    queryFn: () => orderService.getOrders(businessId),
    enabled:
      showReport &&
      status === 'authenticated' &&
      Boolean(user?.id && businessId),
  });
  const form = useForm<IssueFormValues>({
    resolver: zodResolver(issueFormSchema),
    defaultValues: {
      orderId: '',
      consignmentId: '',
      category: 'OTHER',
      desiredOutcome: 'INVESTIGATION',
      title: '',
      description: '',
    },
  });
  const selectedOrderId = useWatch({ control: form.control, name: 'orderId' });
  const consignmentId = useWatch({
    control: form.control,
    name: 'consignmentId',
  });
  const selectedOrder = useQuery({
    queryKey: vendorQueryKeys.order(
      user?.id ?? '',
      businessId,
      selectedOrderId,
    ),
    queryFn: () => orderService.getOrderById(selectedOrderId),
    enabled:
      showReport &&
      status === 'authenticated' &&
      Boolean(user?.id && businessId && selectedOrderId),
  });
  const report = useMutation({
    mutationFn: orderDisputeApiService.report,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      setShowReport(false);
      form.reset();
    },
  });
  const choices = (selectedOrder.data?.consignments ?? [])
    .filter(
      (consignment) =>
        selectedOrder.data?.buyerId === businessId ||
        consignment.supplierId === businessId,
    )
    .filter((consignment) => isValidUuid(consignment.consignmentId));
  const selected = choices.find(
    (choice) => choice.consignmentId === consignmentId,
  );

  const submit = form.handleSubmit((values) => {
    if (!businessId || report.isPending) return;
    if (!selected || selectedOrder.data?.orderId !== values.orderId) {
      form.setError('consignmentId', {
        message: 'Choose a consignment from the selected order.',
      });
      return;
    }
    report.mutate({
      businessId,
      orderId: values.orderId,
      consignmentId: values.consignmentId,
      category: values.category,
      title: values.title,
      description: values.description,
      desiredOutcome: values.desiredOutcome,
    });
  });

  return (
    <main className="container mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-space text-3xl font-bold text-[#112218]">
            Order issues
          </h1>
          <p className="text-sm text-[#475D50]">
            Report a problem with one consignment and follow the buyer/seller
            discussion.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setShowReport((current) => !current)}
          disabled={!businessId}
        >
          {showReport ? 'Close report form' : 'Report an issue'}
        </Button>
      </div>

      {showReport && (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-lg border border-[#D7E4DC] bg-white p-5"
        >
          <h2 className="font-space text-lg font-bold">
            New consignment issue
          </h2>
          {orders.isPending && <p>Loading your orders…</p>}
          {orders.isError && (
            <p role="alert">
              Could not load orders.{' '}
              <Button type="button" onClick={() => void orders.refetch()}>
                Retry
              </Button>
            </p>
          )}
          {orders.isSuccess && orders.data.length === 0 && (
            <p>No orders are available for this business.</p>
          )}
          <Field data-invalid={Boolean(form.formState.errors.orderId)}>
            <FieldLabel htmlFor="issue-order">Order</FieldLabel>
            <select
              id="issue-order"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.orderId)}
              {...form.register('orderId', {
                onChange: () => form.setValue('consignmentId', ''),
              })}
              required
            >
              <option value="">Select an order</option>
              {(orders.data ?? []).map((order) => (
                <option key={order.orderId} value={order.orderId}>
                  {order.orderReference}
                </option>
              ))}
            </select>
            {form.formState.errors.orderId && (
              <FieldError>{form.formState.errors.orderId.message}</FieldError>
            )}
          </Field>
          {selectedOrder.isFetching && <p>Loading consignments…</p>}
          {selectedOrder.isError && (
            <p role="alert">
              Could not load order consignments.{' '}
              <Button
                type="button"
                onClick={() => void selectedOrder.refetch()}
              >
                Retry
              </Button>
            </p>
          )}
          {selectedOrder.isSuccess && choices.length === 0 && (
            <p>No consignments are available for this business.</p>
          )}
          <Field data-invalid={Boolean(form.formState.errors.consignmentId)}>
            <FieldLabel htmlFor="issue-consignment">
              Order consignment
            </FieldLabel>
            <select
              id="issue-consignment"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.consignmentId)}
              {...form.register('consignmentId')}
              required
            >
              <option value="">Select a consignment</option>
              {choices.map((choice) => (
                <option key={choice.consignmentId} value={choice.consignmentId}>
                  {selectedOrder.data?.orderReference} · {choice.consignmentId}
                </option>
              ))}
            </select>
            {form.formState.errors.consignmentId && (
              <FieldError>
                {form.formState.errors.consignmentId.message}
              </FieldError>
            )}
          </Field>
          <Field data-invalid={Boolean(form.formState.errors.category)}>
            <FieldLabel htmlFor="issue-category">Category</FieldLabel>
            <select
              id="issue-category"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.category)}
              {...form.register('category')}
            >
              {categories.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {form.formState.errors.category && (
              <FieldError>{form.formState.errors.category.message}</FieldError>
            )}
          </Field>
          <Field data-invalid={Boolean(form.formState.errors.title)}>
            <FieldLabel htmlFor="issue-title">Title</FieldLabel>
            <Input
              id="issue-title"
              className="mt-1"
              aria-invalid={Boolean(form.formState.errors.title)}
              {...form.register('title')}
              minLength={3}
              maxLength={160}
              required
            />
            {form.formState.errors.title && (
              <FieldError>{form.formState.errors.title.message}</FieldError>
            )}
          </Field>
          <Field data-invalid={Boolean(form.formState.errors.description)}>
            <FieldLabel htmlFor="issue-description">What happened?</FieldLabel>
            <Textarea
              id="issue-description"
              className="mt-1"
              aria-invalid={Boolean(form.formState.errors.description)}
              {...form.register('description')}
              minLength={10}
              maxLength={4000}
              required
            />
            {form.formState.errors.description && (
              <FieldError>
                {form.formState.errors.description.message}
              </FieldError>
            )}
          </Field>
          <Field data-invalid={Boolean(form.formState.errors.desiredOutcome)}>
            <FieldLabel htmlFor="issue-outcome">Requested outcome</FieldLabel>
            <select
              id="issue-outcome"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.desiredOutcome)}
              {...form.register('desiredOutcome')}
            >
              {outcomes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {form.formState.errors.desiredOutcome && (
              <FieldError>
                {form.formState.errors.desiredOutcome.message}
              </FieldError>
            )}
          </Field>
          <p className="text-xs text-[#475D50]">
            A request records your preference. It does not issue a refund or
            change payment status.
          </p>
          {report.isError && (
            <p role="alert" className="text-sm text-red-700">
              {report.error instanceof Error
                ? report.error.message
                : 'Could not report issue.'}
            </p>
          )}
          <Button
            type="submit"
            disabled={
              !selected || report.isPending || form.formState.isSubmitting
            }
          >
            {report.isPending ? 'Submitting…' : 'Submit report'}
          </Button>
        </form>
      )}

      {!businessId && (
        <p role="alert">Select an active business to view its order issues.</p>
      )}
      {disputes.isPending && disputes.isFetching && (
        <p>Loading order issues…</p>
      )}
      {disputes.isError && (
        <p role="alert">
          Could not load order issues.{' '}
          <Button type="button" onClick={() => void disputes.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {disputes.isSuccess && disputes.data.length === 0 && (
        <p>No order issues have been reported for this business.</p>
      )}
      {disputes.isSuccess && disputes.data.length > 0 && (
        <ul className="space-y-3">
          {disputes.data.map((dispute) => (
            <li
              key={dispute.id}
              className="rounded-lg border border-[#D7E4DC] bg-white p-4"
            >
              <Link
                href={`/issues/${dispute.id}`}
                className="font-space font-bold text-[#104426] hover:underline"
              >
                {dispute.title}
              </Link>
              <p className="mt-1 text-sm text-[#475D50]">
                {dispute.order_public_ref || dispute.order_id} ·{' '}
                {dispute.category.replaceAll('_', ' ')} ·{' '}
                {dispute.status.replaceAll('_', ' ')}
              </p>
              <p className="mt-2 text-sm text-[#475D50]">
                {dispute.description}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
