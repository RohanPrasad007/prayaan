'use client';
export { FleetReliability } from './FleetReliability';
import { useRatingScope } from './use-rating-scope';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@vt/ui/components/button';
import { Textarea } from '@vt/ui/components/textarea';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { httpClient } from '@/api/client/httpClient';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface TripReviewContext {
  id: string;
  status: string;
  owner_business_id: string;
  consignments: {
    id: string;
    public_ref?: string;
    status: string;
    seller_business_id: string;
    targets?: {
      businessId: string;
      businessName: string;
      alreadyReviewed: boolean;
    }[];
  }[];
}
const schema = z.object({
  overall: z.string().regex(/^[1-5]$/, 'Choose an overall score from 1 to 5.'),
  communication: z
    .string()
    .regex(/^[1-5]$/, 'Choose a communication score from 1 to 5.'),
  timeliness: z
    .string()
    .regex(/^[1-5]$/, 'Choose a timeliness score from 1 to 5.'),
  comment: z.string().trim().max(2000, 'Use at most 2000 characters.'),
});
type Values = z.infer<typeof schema>;
export function FleetTripReviews({ tripId }: { tripId: string }) {
  const scope = useRatingScope();
  if (!scope.userId || !scope.businessId || !/^[0-9a-f-]{36}$/i.test(tripId))
    return null;
  return (
    <TripReviews
      key={`${scope.userId}:${scope.businessId}:${tripId}`}
      {...scope}
      tripId={tripId}
    />
  );
}
function TripReviews({
  userId,
  businessId,
  tripId,
}: {
  userId: string;
  businessId: string;
  tripId: string;
}) {
  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['fleet', 'review-trip', userId, businessId, tripId],
    queryFn: async () => {
      const trip = await httpClient.get<TripReviewContext>(
        `/api/v1/trips/${tripId}`,
      );
      if (
        trip.id !== tripId ||
        trip.status !== 'DELIVERED' ||
        trip.owner_business_id !== businessId
      )
        return trip;
      const consignments = await Promise.all(
        trip.consignments.map(async (c) => {
          if (c.status !== 'DELIVERED') return c;
          const eligibility = await httpClient.get<{
            consignmentId: string;
            reviewerBusinessId: string;
            targets: {
              businessId: string;
              businessName: string;
              alreadyReviewed: boolean;
            }[];
          }>(`/api/v1/consignments/${c.id}/review-eligibility`, {
            params: { reviewerBusinessId: businessId },
          });
          if (
            eligibility.consignmentId !== c.id ||
            eligibility.reviewerBusinessId !== businessId
          )
            throw new Error('Review scope did not match. Refresh.');
          return {
            ...c,
            targets: eligibility.targets.filter(
              (t) => t.businessId !== businessId,
            ),
          };
        }),
      );
      return { ...trip, consignments };
    },
    retry: false,
  });
  const eligible =
    query.data?.id === tripId &&
    query.data.status === 'DELIVERED' &&
    query.data.owner_business_id === businessId
      ? query.data.consignments.filter((c) => c.status === 'DELIVERED')
      : [];
  return (
    <section
      aria-label={vt('mabbaea0298ba')}
      className="rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">{vt('m0881f9826fe6')}</h2>
      {query.isPending ? (
        <p role="status">{vt('mf14ede374094')}</p>
      ) : query.isError ? (
        <div role="alert">
          {vt('m496e247c777c')}{' '}
          <Button onClick={() => void query.refetch()}>
            {vt('ma0419221eecc')}
          </Button>
        </div>
      ) : eligible.flatMap((c) => c.targets || []).length === 0 ? (
        <p>{vt('mcb2bd4f84a15')}</p>
      ) : (
        eligible.flatMap((c) =>
          (c.targets || []).map((target) => (
            <SellerReview
              key={`${c.id}:${target.businessId}`}
              userId={userId}
              businessId={businessId}
              consignment={c}
              subjectBusinessId={target.businessId}
              subjectBusinessName={target.businessName}
              alreadyReviewed={target.alreadyReviewed}
            />
          )),
        )
      )}
      <p className="text-sm text-ink-muted">{vt('m2c0be8b8434e')}</p>
    </section>
  );
}
function SellerReview({
  userId,
  businessId,
  consignment,
  subjectBusinessId,
  subjectBusinessName,
  alreadyReviewed,
}: {
  userId: string;
  businessId: string;
  consignment: TripReviewContext['consignments'][number];
  subjectBusinessId: string;
  subjectBusinessName: string;
  alreadyReviewed: boolean;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const queryClient = useQueryClient();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      overall: '',
      communication: '',
      timeliness: '',
      comment: '',
    },
  });
  const mutation = useMutation({
    mutationFn: (values: Values) => {
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Workspace changed. Reopen this review.');
      return httpClient.post<{ id: string }>('/api/v1/reviews', {
        ...values,
        overall: Number(values.overall),
        communication: Number(values.communication),
        timeliness: Number(values.timeliness),
        consignmentId: consignment.id,
        reviewerBusinessId: businessId,
        subjectBusinessId,
      });
    },
    retry: false,
  });
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(alreadyReviewed);
  const mounted = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const submit = async (values: Values) => {
    setMessage('');
    try {
      const review = await mutation.mutateAsync(values);
      if (!review?.id)
        throw new Error(
          'Server did not confirm the review. Refresh before retrying.',
        );
      void queryClient.invalidateQueries({
        queryKey: ['fleet', 'ratings', userId, businessId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['fleet', 'ratings', userId, subjectBusinessId],
      });
      if (mounted.current) {
        setConfirmed(true);
        setMessage('Review confirmed by the server.');
      }
    } catch (error) {
      if (mounted.current)
        setMessage(
          error instanceof Error
            ? error.message
            : 'Review not submitted. Your entries are kept.',
        );
    }
  };
  const errors = form.formState.errors;
  return (
    <form
      aria-label={vt('m1b07a21ebb34', {
        v0: subjectBusinessName,
        v1: consignment.public_ref || consignment.id,
      })}
      className="mt-4 grid gap-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (lock.current || confirmed || alreadyReviewed) return;
        lock.current = true;
        void form
          .handleSubmit(submit)(event)
          .finally(() => {
            lock.current = false;
          });
      }}
    >
      <h3 className="font-bold">
        {vt('maff0766a5290')} {subjectBusinessName} ·{' '}
        {consignment.public_ref || consignment.id}
      </h3>
      <p className="text-sm break-all">
        {vt('m20988107458e')} {subjectBusinessName}
      </p>
      {alreadyReviewed && <p role="status">{vt('ma67dedbe6c53')}</p>}
      <fieldset
        disabled={mutation.isPending || confirmed || alreadyReviewed}
        className="grid gap-3 sm:grid-cols-3"
      >
        {(['overall', 'communication', 'timeliness'] as const).map((field) => (
          <Field key={field} data-invalid={!!errors[field]}>
            <FieldLabel
              htmlFor={`${consignment.id}-${subjectBusinessId}-${field}`}
            >
              {field[0]!.toUpperCase() + field.slice(1)} {vt('ma575b79868a2')}
            </FieldLabel>
            <select
              id={`${consignment.id}-${subjectBusinessId}-${field}`}
              className="min-h-11 rounded border p-2"
              aria-invalid={!!errors[field]}
              aria-describedby={
                errors[field]
                  ? `${consignment.id}-${subjectBusinessId}-${field}-error`
                  : undefined
              }
              {...form.register(field)}
            >
              <option value="">{vt('m823289dc68fa')}</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
            {errors[field] && (
              <FieldError
                id={`${consignment.id}-${subjectBusinessId}-${field}-error`}
                errors={[errors[field]]}
              />
            )}
          </Field>
        ))}
        <Field className="sm:col-span-3">
          <FieldLabel
            htmlFor={`${consignment.id}-${subjectBusinessId}-comment`}
          >
            {vt('m61caa7035e77')}
          </FieldLabel>
          <Textarea
            id={`${consignment.id}-${subjectBusinessId}-comment`}
            maxLength={2000}
            {...form.register('comment')}
          />
          {errors.comment && <FieldError errors={[errors.comment]} />}
        </Field>
        <Button type="submit" className="min-h-11 bg-rust text-white">
          {mutation.isPending
            ? vt('m2e041a9b2297')
            : confirmed
              ? vt('m5080adad3378')
              : vt('mcb81e6b1cd1a')}
        </Button>
      </fieldset>
      {!!message && (
        <p role={confirmed ? 'status' : 'alert'}>{workflowText(message)}</p>
      )}
    </form>
  );
}
