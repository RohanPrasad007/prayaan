'use client';
import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { VendorReview, VendorReviewEligibility } from '@vt/api-contract';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@vt/ui/components/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { reviewsService } from './service';
const scores = z.object({
  overall: z.number().int().min(1).max(5),
  communication: z.number().int().min(1).max(5),
  timeliness: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000),
});
type Values = z.infer<typeof scores>;
type Target = VendorReviewEligibility['targets'][number];
const values = (review: VendorReview | null): Partial<Values> => ({
  overall: review?.overall,
  communication: review?.communication,
  timeliness: review?.timeliness,
  comment: review?.comment ?? '',
});

export function ConsignmentReview({
  consignmentId,
  businessId,
  delivered,
}: {
  consignmentId: string;
  businessId: string;
  delivered: boolean;
}) {
  const { user, status } = useAuth();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  return (
    <ScopedReview
      key={`${viewer}:${businessId}:${consignmentId}`}
      consignmentId={consignmentId}
      businessId={businessId}
      delivered={delivered}
      viewer={viewer}
    />
  );
}
function ScopedReview({
  consignmentId,
  businessId,
  delivered,
  viewer,
}: {
  consignmentId: string;
  businessId: string;
  delivered: boolean;
  viewer: string;
}) {
  const [notice, setNotice] = useState(''),
    [subject, setSubject] = useState(''),
    [submissionError, setSubmissionError] = useState('');
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['review-eligibility', viewer, businessId, consignmentId],
    queryFn: () => reviewsService.eligibility(consignmentId, businessId),
    enabled: Boolean(viewer && businessId && delivered),
    retry: false,
  });
  const target = query.data?.targets.find((t) => t.businessId === subject);
  const refresh = async () => {
    const [result] = await Promise.all([
      query.refetch(),
      client.invalidateQueries({ queryKey: ['business-reviews'] }),
    ]);
    return result.data;
  };
  return (
    <section
      className="flex flex-col gap-3 rounded border p-4"
      aria-label="Rate a completed transaction"
    >
      <h3 className="font-semibold">Rate a completed transaction</h3>
      <p>
        Business owners may review another participating business once per
        completed consignment. Reviews publish immediately; edits are audited
        and limited to 14 days while published. Moderation can hide a review.
      </p>
      {!viewer || !businessId ? (
        <p>Sign in and select your business to review this transaction.</p>
      ) : !delivered ? (
        <p>
          Ratings unlock after this consignment is delivered. Cancelled and
          incomplete transactions are ineligible.
        </p>
      ) : query.isPending ? (
        <p role="status">Checking transaction eligibility…</p>
      ) : query.isError ? (
        <>
          <p role="alert">
            Rating access unavailable: {query.error.message}. Reload the
            authoritative state before submitting or editing.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Retry rating eligibility
          </Button>
        </>
      ) : query.data ? (
        <>
          <Field>
            <FieldLabel htmlFor={`review-target-${consignmentId}`}>
              Business to review
            </FieldLabel>
            <NativeSelect
              id={`review-target-${consignmentId}`}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setNotice('');
                setSubmissionError('');
              }}
            >
              <NativeSelectOption value="">
                Select an eligible counterparty
              </NativeSelectOption>
              {query.data.targets.map((t) => (
                <NativeSelectOption key={t.businessId} value={t.businessId}>
                  {t.businessName}
                  {t.alreadyReviewed ? ' · already reviewed' : ''}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          {!query.data.targets.length && (
            <p>No eligible counterpart businesses are available.</p>
          )}
          {target && (
            <ReviewEditor
              key={`${target.businessId}:${target.existingReview?.id ?? 'new'}`}
              viewer={viewer}
              target={target}
              consignmentId={consignmentId}
              reviewerBusinessId={businessId}
              onRefresh={refresh}
              onError={setSubmissionError}
              onSaved={(review) => {
                setSubmissionError('');
                setNotice(
                  review.status === 'PUBLISHED'
                    ? 'Your verified review is published.'
                    : `Review saved with server status ${review.status}.`,
                );
              }}
            />
          )}
        </>
      ) : null}
      <Button
        type="button"
        variant="outline"
        disabled={!delivered || query.isFetching || !viewer || !businessId}
        onClick={() => void refresh()}
      >
        Refresh transaction reviews
      </Button>
      {notice && <p role="status">{notice}</p>}
      {submissionError && <p role="alert">{submissionError}</p>}
    </section>
  );
}
function ReviewEditor({
  target,
  consignmentId,
  reviewerBusinessId,
  onRefresh,
  onSaved,
  onError,
  viewer,
}: {
  target: Target;
  consignmentId: string;
  reviewerBusinessId: string;
  viewer: string;
  onRefresh: () => Promise<VendorReviewEligibility | undefined>;
  onSaved: (review: VendorReview) => void;
  onError: (message: string) => void;
}) {
  const review = target.existingReview ?? null;
  const [version, setVersion] = useState(review?.version),
    [busy, setBusy] = useState(false),
    [historyOpen, setHistoryOpen] = useState(false);
  const lock = useRef(false);
  const form = useForm<Values>({
    resolver: zodResolver(scores),
    defaultValues: values(review),
  });
  const history = useQuery({
    queryKey: [
      'review-history',
      viewer,
      reviewerBusinessId,
      review?.id,
      review?.version,
    ],
    queryFn: () => reviewsService.history(review!.id),
    enabled: Boolean(review && historyOpen),
    retry: false,
  });
  const stale = review?.version !== version;
  const closed = Boolean(review && !target.canEdit);
  const unsupported = target.alreadyReviewed && !review;
  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(async (input) => {
      if (busy || lock.current || stale || closed || unsupported) return;
      lock.current = true;
      setBusy(true);
      onError('');
      let confirmed = false;
      try {
        const body = { ...input, comment: input.comment || null };
        const result = review
          ? await reviewsService.edit(review.id, {
              ...body,
              expectedVersion: version!,
            })
          : await reviewsService.create({
              ...body,
              consignmentId,
              reviewerBusinessId,
              subjectBusinessId: target.businessId,
            });
        setVersion(result.version);
        form.reset(values(result));
        onSaved(result);
        confirmed = true;
        await onRefresh();
      } catch (reason) {
        onError(
          confirmed
            ? 'Review saved, but current details could not be refreshed. Reload before editing.'
            : reason instanceof Error
              ? reason.message
              : 'Review could not be confirmed. Reload its authoritative state before retrying.',
        );
        try {
          await onRefresh();
        } catch {
          /* The persisted submission error remains visible. */
        }
      } finally {
        lock.current = false;
        setBusy(false);
      }
    })(event);
  return (
    <div className="flex flex-col gap-3">
      {review && (
        <>
          <Badge variant="secondary">
            {review.status === 'HIDDEN'
              ? 'Hidden by moderation'
              : review.status === 'PENDING'
                ? 'Pending moderation'
                : 'Published'}{' '}
            · revision {review.version}
          </Badge>
          {closed && (
            <p>
              Editing is unavailable in this state or after the 14-day limit.
              The review and audit history remain recorded.
            </p>
          )}
        </>
      )}
      {unsupported && (
        <p role="alert">
          Your review already exists, but its current details could not be
          loaded. Refresh before editing; do not submit another review.
        </p>
      )}
      {stale && (
        <p role="alert">
          Review changed while you were editing. Reload its current version
          before making another edit.
        </p>
      )}
      <form onSubmit={submit} noValidate>
        <FieldSet disabled={busy || closed || stale || unsupported}>
          <FieldLegend>
            {review ? 'Edit your review' : 'Publish a verified review'}
          </FieldLegend>
          <FieldGroup>
            {(['overall', 'communication', 'timeliness'] as const).map(
              (name) => (
                <Field
                  key={name}
                  data-invalid={Boolean(form.formState.errors[name])}
                >
                  <FieldLabel
                    htmlFor={`${consignmentId}-${target.businessId}-${name}`}
                  >
                    {name[0].toUpperCase() + name.slice(1)} score
                  </FieldLabel>
                  <NativeSelect
                    id={`${consignmentId}-${target.businessId}-${name}`}
                    {...form.register(name, { valueAsNumber: true })}
                    aria-invalid={Boolean(form.formState.errors[name])}
                  >
                    <NativeSelectOption value="">Choose 1–5</NativeSelectOption>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <NativeSelectOption key={n} value={n}>
                        {n} / 5
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  {form.formState.errors[name] && (
                    <FieldError>
                      Choose an integer score from 1 to 5.
                    </FieldError>
                  )}
                </Field>
              ),
            )}
            <Field data-invalid={Boolean(form.formState.errors.comment)}>
              <FieldLabel
                htmlFor={`review-comment-${consignmentId}-${target.businessId}`}
              >
                Comment (optional)
              </FieldLabel>
              <Textarea
                id={`review-comment-${consignmentId}-${target.businessId}`}
                maxLength={2000}
                {...form.register('comment')}
              />
              {form.formState.errors.comment && (
                <FieldError>{form.formState.errors.comment.message}</FieldError>
              )}
            </Field>
            <Button
              type="submit"
              disabled={busy || closed || stale || unsupported}
            >
              {busy
                ? 'Saving review…'
                : review
                  ? 'Save audited edit'
                  : 'Publish review'}
            </Button>
          </FieldGroup>
        </FieldSet>
      </form>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={async () => {
          const updated = await onRefresh();
          if (!updated) return;
          const current =
            updated.targets.find((t) => t.businessId === target.businessId)
              ?.existingReview ?? null;
          setVersion(current?.version);
          form.reset(values(current));
          onError('');
        }}
      >
        Reload review form
      </Button>
      {review && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setHistoryOpen((v) => !v)}
        >
          {historyOpen ? 'Hide revision history' : 'View revision history'}
        </Button>
      )}
      {historyOpen &&
        (history.isPending ? (
          <p role="status">Loading private revision history…</p>
        ) : history.isError ? (
          <>
            <p role="alert">
              Revision history unavailable: {history.error.message}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void history.refetch()}
            >
              Retry revision history
            </Button>
          </>
        ) : !history.data?.length ? (
          <p>
            No revision history was returned. Refresh this review before relying
            on its audit.
          </p>
        ) : (
          <ol>
            {history.data.map((row) => (
              <li key={row.version}>
                Revision {row.version} · {row.status} · overall {row.overall}/5
                {row.change_reason ? ` · ${row.change_reason}` : ''}
              </li>
            ))}
          </ol>
        ))}
    </div>
  );
}
