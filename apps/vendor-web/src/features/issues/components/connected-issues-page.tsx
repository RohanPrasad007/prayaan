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
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { isValidUuid } from '@/lib/api-client';
import { orderService } from '@/services';
import { orderDisputeApiService } from '@/services/api/order-dispute-api.service';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
            {vt('mc6128b48656c')}
          </h1>
          <p className="text-sm text-[#475D50]">{vt('m1f3ad8cab2e3')}</p>
        </div>
        <Button
          type="button"
          onClick={() => setShowReport((current) => !current)}
          disabled={!businessId}
        >
          {showReport ? vt('m4d2b9c2d58a8') : vt('m635ae219ad13')}
        </Button>
      </div>

      {showReport && (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-lg border border-[#D7E4DC] bg-white p-5"
        >
          <h2 className="font-space text-lg font-bold">
            {vt('m234b1cedd7f7')}
          </h2>
          {orders.isPending && <p>{vt('mc0df4899b421')}</p>}
          {orders.isError && (
            <p role="alert">
              {vt('m5151371987c8')}{' '}
              <Button type="button" onClick={() => void orders.refetch()}>
                {vt('m942087cc2d41')}
              </Button>
            </p>
          )}
          {orders.isSuccess && orders.data.length === 0 && (
            <p>{vt('m70da29e333a7')}</p>
          )}
          <Field data-invalid={Boolean(form.formState.errors.orderId)}>
            <FieldLabel htmlFor="issue-order">{vt('m6be090825c99')}</FieldLabel>
            <select
              id="issue-order"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.orderId)}
              {...form.register('orderId', {
                onChange: () => form.setValue('consignmentId', ''),
              })}
              required
            >
              <option value="">{vt('m49fd771cb18c')}</option>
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
          {selectedOrder.isFetching && <p>{vt('m7fac375bf440')}</p>}
          {selectedOrder.isError && (
            <p role="alert">
              {vt('mca63756d59dc')}{' '}
              <Button
                type="button"
                onClick={() => void selectedOrder.refetch()}
              >
                {vt('m942087cc2d41')}
              </Button>
            </p>
          )}
          {selectedOrder.isSuccess && choices.length === 0 && (
            <p>{vt('mdf4ba7b845c3')}</p>
          )}
          <Field data-invalid={Boolean(form.formState.errors.consignmentId)}>
            <FieldLabel htmlFor="issue-consignment">
              {vt('m99bb5a1561c8')}
            </FieldLabel>
            <select
              id="issue-consignment"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.consignmentId)}
              {...form.register('consignmentId')}
              required
            >
              <option value="">{vt('m8376f6f502d1')}</option>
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
            <FieldLabel htmlFor="issue-category">
              {vt('m292c06f0045a')}
            </FieldLabel>
            <select
              id="issue-category"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.category)}
              {...form.register('category')}
            >
              {categories.map((item) => (
                <option key={item.value} value={item.value}>
                  {workflowText(item.label)}
                </option>
              ))}
            </select>
            {form.formState.errors.category && (
              <FieldError>{form.formState.errors.category.message}</FieldError>
            )}
          </Field>
          <Field data-invalid={Boolean(form.formState.errors.title)}>
            <FieldLabel htmlFor="issue-title">{vt('m7e8cd2056da7')}</FieldLabel>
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
            <FieldLabel htmlFor="issue-description">
              {vt('mc4dc542b511f')}
            </FieldLabel>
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
            <FieldLabel htmlFor="issue-outcome">
              {vt('m96f5c0646d04')}
            </FieldLabel>
            <select
              id="issue-outcome"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              aria-invalid={Boolean(form.formState.errors.desiredOutcome)}
              {...form.register('desiredOutcome')}
            >
              {outcomes.map((item) => (
                <option key={item.value} value={item.value}>
                  {workflowText(item.label)}
                </option>
              ))}
            </select>
            {form.formState.errors.desiredOutcome && (
              <FieldError>
                {form.formState.errors.desiredOutcome.message}
              </FieldError>
            )}
          </Field>
          <p className="text-xs text-[#475D50]">{vt('m552e9979ba09')}</p>
          {report.isError && (
            <p role="alert" className="text-sm text-red-700">
              {report.error instanceof Error
                ? workflowError(report.error)
                : vt('m3aed0d543a92')}
            </p>
          )}
          <Button
            type="submit"
            disabled={
              !selected || report.isPending || form.formState.isSubmitting
            }
          >
            {report.isPending ? vt('m49195f559e4a') : vt('mb41fd589ad91')}
          </Button>
        </form>
      )}

      {!businessId && <p role="alert">{vt('mb1fc2019cd3f')}</p>}
      {disputes.isPending && disputes.isFetching && (
        <p>{vt('m31329aeeba63')}</p>
      )}
      {disputes.isError && (
        <p role="alert">
          {vt('m07e4e55951e2')}{' '}
          <Button type="button" onClick={() => void disputes.refetch()}>
            {vt('m942087cc2d41')}
          </Button>
        </p>
      )}
      {disputes.isSuccess && disputes.data.length === 0 && (
        <p>{vt('me7b65db130f5')}</p>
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
