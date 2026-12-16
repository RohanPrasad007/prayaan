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
} from '@/i18n/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { reviewsService } from './service';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m6f654351ac41')}
    >
      <h3 className="font-semibold">{vt('m6f654351ac41')}</h3>
      <p>{vt('m0fbdbcbc214d')}</p>
      {!viewer || !businessId ? (
        <p>{vt('m0022fe577fbe')}</p>
      ) : !delivered ? (
        <p>{vt('m231f200a72b2')}</p>
      ) : query.isPending ? (
        <p role="status">{vt('m4f303bd3f0a4')}</p>
      ) : query.isError ? (
        <>
          <p role="alert">
            {vt('mbcb72f50dd6e')} {workflowError(query.error.message)}
            {vt('maac04c2977c9')}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            {vt('mf2331be9ef33')}
          </Button>
        </>
      ) : query.data ? (
        <>
          <Field>
            <FieldLabel htmlFor={`review-target-${consignmentId}`}>
              {vt('m624e68f94c55')}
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
                {vt('m434b9438446a')}
              </NativeSelectOption>
              {query.data.targets.map((t) => (
                <NativeSelectOption key={t.businessId} value={t.businessId}>
                  {t.businessName}
                  {t.alreadyReviewed ? vt('me2e1bac93316') : ''}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          {!query.data.targets.length && <p>{vt('m2449d049c1ce')}</p>}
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
        {vt('m1de436dd29b7')}
      </Button>
      {notice && <p role="status">{workflowText(notice)}</p>}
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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
              ? vt('m492abfb080ae')
              : review.status === 'PENDING'
                ? vt('m8d7400e80f38')
                : vt('m2ef42ec21d93')}{' '}
            {vt('mc281c642339e')} {review.version}
          </Badge>
          {closed && <p>{vt('mb247604f909e')}</p>}
        </>
      )}
      {unsupported && <p role="alert">{vt('m69a76c4835f8')}</p>}
      {stale && <p role="alert">{vt('me0c6c517987b')}</p>}
      <form onSubmit={submit} noValidate>
        <FieldSet disabled={busy || closed || stale || unsupported}>
          <FieldLegend>
            {review ? vt('m83237cdf113b') : vt('m6e9f8fbde383')}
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
                    {name[0].toUpperCase() + name.slice(1)}{' '}
                    {vt('ma575b79868a2')}
                  </FieldLabel>
                  <NativeSelect
                    id={`${consignmentId}-${target.businessId}-${name}`}
                    {...form.register(name, { valueAsNumber: true })}
                    aria-invalid={Boolean(form.formState.errors[name])}
                  >
                    <NativeSelectOption value="">
                      {vt('m6c64acf57593')}
                    </NativeSelectOption>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <NativeSelectOption key={n} value={n}>
                        {n} / 5
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  {form.formState.errors[name] && (
                    <FieldError>{vt('mb4e6f2c28c8f')}</FieldError>
                  )}
                </Field>
              ),
            )}
            <Field data-invalid={Boolean(form.formState.errors.comment)}>
              <FieldLabel
                htmlFor={`review-comment-${consignmentId}-${target.businessId}`}
              >
                {vt('mc271966972e6')}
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
                ? vt('mecccc3f1f8dd')
                : review
                  ? vt('mda142ef8bfa6')
                  : vt('mf795632a1e3f')}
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
        {vt('m5342329b0143')}
      </Button>
      {review && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setHistoryOpen((v) => !v)}
        >
          {historyOpen ? vt('m32ab1f69f93b') : vt('mb879e1c8e5f0')}
        </Button>
      )}
      {historyOpen &&
        (history.isPending ? (
          <p role="status">{vt('m3e3653015fc8')}</p>
        ) : history.isError ? (
          <>
            <p role="alert">
              {vt('m4d3b2ee088e6')} {workflowError(history.error)}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void history.refetch()}
            >
              {vt('mf4c2dce75782')}
            </Button>
          </>
        ) : !history.data?.length ? (
          <p>{vt('m6f84155b2710')}</p>
        ) : (
          <ol>
            {history.data.map((row) => (
              <li key={row.version}>
                {vt('m2e516d68f42f')} {row.version} · {row.status}{' '}
                {vt('m82e89745d87f')} {row.overall}/5
                {row.change_reason ? ` · ${row.change_reason}` : ''}
              </li>
            ))}
          </ol>
        ))}
    </div>
  );
}
