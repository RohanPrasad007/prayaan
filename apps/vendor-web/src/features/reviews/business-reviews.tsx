'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { reviewsService } from './service';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowLocale = useWorkflowLocale();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m6f69f8143dfe', { v0: label })}
    >
      <h3 className="font-semibold">
        {label} {vt('m660d2cae16ac')}
      </h3>
      {!viewer ? (
        <p>{vt('mb89a079d0626')}</p>
      ) : query.isPending ? (
        <p role="status">{vt('mc5bc15e75a97')}</p>
      ) : query.isError ? (
        <>
          <p role="alert">
            {vt('m4ed0a718bf39')} {workflowError(query.error.message)}
            {vt('m97aba0e60bae')}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            {vt('m7ba49c79c35c')}
          </Button>
        </>
      ) : query.data ? (
        <>
          <Badge variant="secondary">
            {query.data.metrics.status === 'NO_RATINGS'
              ? vt('m83477640e459')
              : query.data.metrics.status === 'LIMITED_SAMPLE'
                ? vt('mef3d0aeba851')
                : vt('ma45135b25b7a')}
          </Badge>
          <p>
            {query.data.metrics.sampleCount} {vt('m209f0df2e901')}{' '}
            {query.data.metrics.sampleCount === 1
              ? vt('mc97ace4c8fef')
              : vt('m546410512038')}
          </p>
          {query.data.metrics.sampleCount > 0 && (
            <dl className="grid grid-cols-2 gap-2">
              <dt>{vt('m715b1458abbe')}</dt>
              <dd>
                {query.data.metrics.overallMean ?? vt('mca1844969742')} / 5
              </dd>
              <dt>{vt('m3981a2b9c1ef')}</dt>
              <dd>
                {query.data.metrics.communicationMean ?? vt('mca1844969742')} /
                5
              </dd>
              <dt>{vt('m73bf4f45e8d8')}</dt>
              <dd>
                {query.data.metrics.timelinessMean ?? vt('mca1844969742')} / 5
              </dd>
            </dl>
          )}
          <p className="text-sm text-muted-foreground">
            {query.data.metrics.notice} {vt('m5f41fffc4126')}
          </p>
          {query.data.data.map((review) => (
            <article
              key={review.id}
              className="flex flex-col gap-1 rounded border p-3"
            >
              <p>
                {vt('maa32d025deb5')}{' '}
                {new Date(review.createdAt).toLocaleDateString(workflowLocale)}{' '}
                {vt('mc281c642339e')} {review.version}
              </p>
              <p>
                {vt('m715b1458abbe')} {review.overall}
                {vt('m844b79a9582d')} {review.communication}
                {vt('m0637a2d32c24')} {review.timeliness}/5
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
              {vt('m94183e64506b')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!offset || query.isFetching}
              onClick={() => setOffset((v) => Math.max(0, v - 20))}
            >
              {vt('mc5a6f022071b')}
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
              {vt('m8757e600fcf6')}
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}
