'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { reviewsService } from './service';

export function BusinessReviews({
  businessId,
  label,
}: {
  businessId: string;
  label: string;
}) {
  const { user, status } = useAuth();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  return (
    <Profile
      key={`${viewer}:${businessId}`}
      businessId={businessId}
      label={label}
      viewer={viewer}
    />
  );
}
function Profile({
  businessId,
  label,
  viewer,
}: {
  businessId: string;
  label: string;
  viewer: string;
}) {
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ['business-reviews', viewer, businessId, offset],
    queryFn: () => reviewsService.profile(businessId, offset),
    enabled: Boolean(viewer && businessId),
    retry: false,
  });
  return (
    <section
      className="flex flex-col gap-3 rounded border p-4"
      aria-label={`Verified reviews for ${label}`}
    >
      <h3 className="font-semibold">{label} · verified transaction reviews</h3>
      {!viewer ? (
        <p>Sign in to view business reviews.</p>
      ) : query.isPending ? (
        <p role="status">Loading verified reviews…</p>
      ) : query.isError ? (
        <>
          <p role="alert">
            Could not load this profile: {query.error.message}. This is not a
            zero-rating result.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Retry business reviews
          </Button>
        </>
      ) : query.data ? (
        <>
          <Badge variant="secondary">
            {query.data.metrics.status === 'NO_RATINGS'
              ? 'No rating history'
              : query.data.metrics.status === 'LIMITED_SAMPLE'
                ? 'Limited sample'
                : 'Observed ratings'}
          </Badge>
          <p>
            {query.data.metrics.sampleCount} published verified{' '}
            {query.data.metrics.sampleCount === 1 ? 'review' : 'reviews'}
          </p>
          {query.data.metrics.sampleCount > 0 && (
            <dl className="grid grid-cols-2 gap-2">
              <dt>Overall</dt>
              <dd>{query.data.metrics.overallMean ?? 'Unavailable'} / 5</dd>
              <dt>Communication</dt>
              <dd>
                {query.data.metrics.communicationMean ?? 'Unavailable'} / 5
              </dd>
              <dt>Timeliness</dt>
              <dd>{query.data.metrics.timelinessMean ?? 'Unavailable'} / 5</dd>
            </dl>
          )}
          <p className="text-sm text-muted-foreground">
            {query.data.metrics.notice} Ratings are subjective; they do not
            guarantee future performance.
          </p>
          {query.data.data.map((review) => (
            <article
              key={review.id}
              className="flex flex-col gap-1 rounded border p-3"
            >
              <p>
                Verified completed consignment ·{' '}
                {new Date(review.createdAt).toLocaleDateString('en-IN')} ·
                revision {review.version}
              </p>
              <p>
                Overall {review.overall}/5 · Communication{' '}
                {review.communication}/5 · Timeliness {review.timeliness}/5
              </p>
              {review.comment && (
                <p className="whitespace-pre-wrap">{review.comment}</p>
              )}
            </article>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              Refresh business reviews
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!offset || query.isFetching}
              onClick={() => setOffset((v) => Math.max(0, v - 20))}
            >
              Previous reviews
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={
                query.isFetching ||
                offset + query.data.data.length >=
                  query.data.metrics.sampleCount
              }
              onClick={() => setOffset((v) => v + 20)}
            >
              More reviews
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}
