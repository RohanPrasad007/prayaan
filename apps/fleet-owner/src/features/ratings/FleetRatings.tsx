import { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@vt/ui/components/button';
import { Textarea } from '@vt/ui/components/textarea';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
interface Metrics {
  sampleCount: number;
  overallMean: string | null;
  communicationMean: string | null;
  timelinessMean: string | null;
  status: string;
  notice: string;
}
interface Review {
  id: string;
  reviewerBusinessId: string;
  consignmentId: string;
  overall: number;
  comment: string | null;
}
function useScope() {
  const { session } = useAuth();
  return {
    userId: session?.user?.userId ?? session?.userId ?? '',
    businessId: apiOwnerRepository.getActiveBusinessId() || '',
  };
}
export function FleetReliability() {
  const scope = useScope();
  return scope.userId && scope.businessId ? (
    <Reliability key={`${scope.userId}:${scope.businessId}`} {...scope} />
  ) : null;
}
function Reliability({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const query = useQuery({
    queryKey: ['fleet', 'ratings', userId, businessId],
    queryFn: () =>
      httpClient.get<{ data: Review[]; metrics: Metrics }>(
        `/api/v1/businesses/${encodeURIComponent(businessId)}/reviews`,
        { preserveEnvelope: true },
      ),
    retry: false,
  });
  return (
    <section
      aria-label="Fleet ratings"
      className="rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">Ratings from completed consignments</h2>
      {query.isPending && <p role="status">Loading ratings…</p>}
      {query.isError ? (
        <div role="alert">
          Could not load ratings.{' '}
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry ratings
          </Button>
        </div>
      ) : (
        query.data?.metrics && (
          <>
            <p>
              {query.data.metrics.sampleCount === 0
                ? 'No ratings yet. No score is assumed.'
                : `${query.data.metrics.overallMean ?? 'Unavailable'} / 5 · ${query.data.metrics.sampleCount} published reviews`}
            </p>
            {query.data.metrics.sampleCount > 0 && (
              <p>
                Communication:{' '}
                {query.data.metrics.communicationMean ?? 'Unavailable'} / 5 ·
                Timeliness: {query.data.metrics.timelinessMean ?? 'Unavailable'}{' '}
                / 5
              </p>
            )}
            {query.data.metrics.status === 'LIMITED_SAMPLE' && (
              <p>Limited sample: fewer than five published reviews.</p>
            )}
            <p className="text-sm text-ink-muted">
              {query.data.metrics.notice}
            </p>
          </>
        )
      )}
    </section>
  );
}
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
  const scope = useScope();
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
      aria-label="Completed transport reviews"
      className="rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">Review completed transport</h2>
      {query.isPending ? (
        <p role="status">Checking completed consignments…</p>
      ) : query.isError ? (
        <div role="alert">
          Could not check review eligibility.{' '}
          <Button onClick={() => void query.refetch()}>
            Retry eligibility
          </Button>
        </div>
      ) : eligible.flatMap((c) => c.targets || []).length === 0 ? (
        <p>No eligible completed transaction in this workspace.</p>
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
      <p className="text-sm text-ink-muted">
        Only owners of participating businesses may review a completed
        consignment. The server rechecks eligibility and prevents duplicate or
        self reviews.
      </p>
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
      aria-label={`Review ${subjectBusinessName} for ${consignment.public_ref || consignment.id}`}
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
        Review {subjectBusinessName} ·{' '}
        {consignment.public_ref || consignment.id}
      </h3>
      <p className="text-sm break-all">
        Completed consignment review for {subjectBusinessName}
      </p>
      {alreadyReviewed && (
        <p role="status">
          A review already exists for this business and consignment.
        </p>
      )}
      <fieldset
        disabled={mutation.isPending || confirmed || alreadyReviewed}
        className="grid gap-3 sm:grid-cols-3"
      >
        {(['overall', 'communication', 'timeliness'] as const).map((field) => (
          <Field key={field} data-invalid={!!errors[field]}>
            <FieldLabel
              htmlFor={`${consignment.id}-${subjectBusinessId}-${field}`}
            >
              {field[0]!.toUpperCase() + field.slice(1)} score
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
              <option value="">Choose score</option>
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
            Review comment (optional)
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
            ? 'Submitting review…'
            : confirmed
              ? 'Review submitted'
              : 'Submit review'}
        </Button>
      </fieldset>
      {!!message && <p role={confirmed ? 'status' : 'alert'}>{message}</p>}
    </form>
  );
}
