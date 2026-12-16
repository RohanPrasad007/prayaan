import { useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { httpClient } from '@/api/client/httpClient';
import { useRatingScope } from './use-rating-scope';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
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
export function FleetReliability() {
  const scope = useRatingScope();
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
  const { t, language } = useVtNamespace('vtFleetProfile');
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
      aria-label={t('ratingsRegion')}
      lang={indianLocales[language]}
      className="rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">{t('ratingsTitle')}</h2>
      {query.isPending && <p role="status">{t('ratingsLoading')}</p>}
      {query.isError ? (
        <div role="alert">
          {t('ratingsFailed')} <code>FLEET_RATINGS_UNAVAILABLE</code>{' '}
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? t('ratingsLoading') : t('ratingsRetry')}
          </Button>
        </div>
      ) : (
        query.data?.metrics && (
          <>
            <p>
              {query.data.metrics.sampleCount === 0
                ? t('noRatings')
                : t('published', {
                    count: query.data.metrics.sampleCount,
                    total: new Intl.NumberFormat(
                      indianLocales[language],
                    ).format(query.data.metrics.sampleCount),
                    score: query.data.metrics.overallMean ?? t('unavailable'),
                  })}
            </p>
            {query.data.metrics.sampleCount > 0 && (
              <p>
                {t('ratingDetails', {
                  communication:
                    query.data.metrics.communicationMean ?? t('unavailable'),
                  timeliness:
                    query.data.metrics.timelinessMean ?? t('unavailable'),
                })}
              </p>
            )}
            {query.data.metrics.status === 'LIMITED_SAMPLE' && (
              <p>{t('limitedSample')}</p>
            )}
            <p className="text-sm text-ink-muted">{t('ratingsPolicy')}</p>
          </>
        )
      )}
    </section>
  );
}
