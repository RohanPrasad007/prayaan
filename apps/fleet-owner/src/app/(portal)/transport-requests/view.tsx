'use client';
import { RequestFacts } from '@/features/requests/RequestFacts';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@vt/ui/components/dialog';
import { ToggleGroup, ToggleGroupItem } from '@vt/ui/components/toggle-group';
import { Button, EmptyState } from '@/components';
import { Field, FieldLabel, FieldError, FieldGroup } from '@/i18n/field';
import { Link, useSearchParams } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { ApiError } from '@/api/client/apiError';
import { transportRequestService } from '@/services/transportRequest.service';
import { assignmentService } from '@/services/assignment.service';
import { useRequestMessages } from '@/i18n/requests';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';
import { operationFailure } from '@/services/operationFeedback';
import type { TransportRequest } from '@/models';
import {
  stage,
  prioritize,
  actionable,
  requestAssignments,
} from '@/features/requests/queue';
import { PoolInvitations } from '@/components/pooling/PoolInvitations';
import { ActivePooling } from '@/components/pooling/ActivePooling';
const PAGE_SIZE = 6,
  filters = [
    'ALL',
    'NEW',
    'REVIEWING',
    'ACCEPTED',
    'REJECTED',
    'CLOSED',
  ] as const;
type Filter = (typeof filters)[number];
type Action = 'accept' | 'decline';
export function TransportRequestsPage() {
  const { session } = useAuth(),
    vt = useWorkflowMessages();
  const userId = session?.user?.userId ?? session?.userId ?? '',
    businessId = apiOwnerRepository.getActiveBusinessId() ?? '';
  if (!userId || !businessId) return <p role="alert">{vt('mb48c2bad3dd4')}</p>;
  return (
    <RequestQueue
      key={`${userId}:${businessId}`}
      userId={userId}
      businessId={businessId}
    />
  );
}
function RequestQueue({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const { t } = useRequestMessages(),
    vt = useWorkflowMessages(),
    workflowError = useWorkflowError(),
    [params] = useSearchParams(),
    client = useQueryClient();
  const queryKey = ['fleet', 'transport-requests', userId, businessId];
  const live = useRef(false),
    lock = useRef(false),
    trigger = useRef<HTMLButtonElement | null>(null),
    heading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const inScope = () =>
    live.current && apiOwnerRepository.getActiveBusinessId() === businessId;
  const requestsQuery = useQuery({
    queryKey,
    queryFn: () => transportRequestService.listRequests(),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const assignmentsQuery = useQuery({
    queryKey: ['fleet', 'request-assignments', userId, businessId],
    queryFn: () => assignmentService.listAssignments(),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const assignments = assignmentsQuery.isSuccess ? assignmentsQuery.data : null;
  const rows = useMemo(
    () => prioritize(requestsQuery.data ?? [], businessId),
    [requestsQuery.data, businessId],
  );
  const [filter, setFilter] = useState<Filter>('ALL'),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(1);
  const [selection, setSelection] = useState<{
      id: string;
      action: Action;
    } | null>(null),
    [message, setMessage] = useState(''),
    [failure, setFailure] = useState(''),
    [needsReconcile, setNeedsReconcile] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ reason: string }>({
    resolver: zodResolver(
      z.object({
        reason: z
          .string()
          .trim()
          .min(3, t('reasonError'))
          .max(500, t('reasonError')),
      }),
    ),
    defaultValues: { reason: '' },
  });
  const mutation = useMutation({
    mutationFn: ({
      id,
      action,
      reason,
    }: {
      id: string;
      action: Action;
      reason?: string;
    }) =>
      action === 'accept'
        ? transportRequestService.safeAcceptRequest(id)
        : transportRequestService.safeRejectRequest(id, reason),
    retry: false,
  });
  const selected = selection
    ? rows.find((row) => row.id === selection.id)
    : undefined;
  const scopeAllowed = (r: TransportRequest) =>
    !r.ownerBusinessId || r.ownerBusinessId === businessId;
  const canAct = (r: TransportRequest, action: Action) =>
    actionable(r, businessId) &&
    requestAssignments(r, assignments).length === 0 &&
    (action === 'accept'
      ? r.freightStatus === 'ACCEPTED'
      : r.ownerBusinessId === businessId);
  const fresh =
    !requestsQuery.isError &&
    !requestsQuery.isFetching &&
    requestsQuery.isSuccess;
  const open = (
    row: TransportRequest,
    action: Action,
    target: HTMLButtonElement,
  ) => {
    if (lock.current || !fresh || !canAct(row, action)) return;
    trigger.current = target;
    reset();
    setFailure('');
    setNeedsReconcile(false);
    setSelection({ id: row.id, action });
  };
  const refresh = async () => {
    const [result] = await Promise.all([
      requestsQuery.refetch(),
      assignmentsQuery.refetch(),
    ]);
    if (!inScope()) return;
    if (result.isSuccess) {
      setNeedsReconcile(false);
      setFailure('');
    }
  };
  const submit = async (reason?: string) => {
    if (
      !selected ||
      !selection ||
      lock.current ||
      !fresh ||
      needsReconcile ||
      !inScope() ||
      !canAct(selected, selection.action)
    )
      return;
    const request = selected,
      action = selection.action;
    lock.current = true;
    setFailure('');
    try {
      let result;
      try {
        result = await mutation.mutateAsync({ id: request.id, action, reason });
      } catch (error) {
        result = operationFailure<TransportRequest>(error, 'transport request');
      }
      if (!inScope()) return;
      if (
        !result.success ||
        !result.data ||
        result.data.id !== request.id ||
        result.data.ownerBusinessId !== businessId ||
        result.data.status !== (action === 'accept' ? 'ACCEPTED' : 'REJECTED')
      ) {
        setFailure(result.message || t('reconcile'));
        setNeedsReconcile(true);
        return;
      }
      const saved = result.data;
      client.setQueryData<TransportRequest[]>(queryKey, (old) =>
        old?.map((row) =>
          row.id === saved.id
            ? {
                ...row,
                status: saved.status,
                sourceStatus: action === 'accept' ? 'ACCEPTED' : 'REJECTED',
                ownerBusinessId: saved.ownerBusinessId,
                ownershipKnown: true,
                planningState: saved.planningState ?? row.planningState,
                rejectionReason: saved.rejectionReason ?? row.rejectionReason,
                decidedAt: saved.decidedAt ?? row.decidedAt,
              }
            : row,
        ),
      );
      setMessage(
        `${request.displayRef || request.publicRef} · ${t(action === 'accept' ? 'accepted' : 'declined')}`,
      );
      setSelection(null);
      reset();
      void client.invalidateQueries({ queryKey });
    } finally {
      lock.current = false;
    }
  };
  const submitDecline = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSubmit((values) => submit(values.reason))(event);
  };
  const matches = (row: TransportRequest, key: Filter) =>
    key === 'ALL' ||
    (key === 'CLOSED'
      ? ['REJECTED', 'EXPIRED', 'CANCELLED'].includes(stage(row))
      : stage(row) === key);
  const filtered = rows.filter(
    (row) =>
      matches(row, filter) &&
      [
        row.displayRef,
        row.publicRef,
        row.routeSummary,
        row.origin?.locationName,
        row.destination?.locationName,
        row.cargo?.commodityName,
      ].some((value) =>
        (value ?? '').toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)),
    currentPage = Math.min(page, pages),
    displayed = filtered.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE,
    );
  const filteredActive = filter !== 'ALL' || Boolean(search.trim());
  const poolRequestId = params.get('poolRequestId') ?? '',
    poolTripId = params.get('poolTripId') ?? '';
  const denied =
    requestsQuery.error instanceof ApiError &&
    [401, 403].includes(requestsQuery.error.status);
  if (denied)
    return (
      <div role="alert">
        <p>{t('sourceFailure')}</p>
        <Button onClick={() => void refresh()}>{t('refresh')}</Button>
      </div>
    );
  return (
    <div data-testid="transport-requests-page" className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-card border border-line bg-white p-5 sm:p-6">
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">
            {t('title')}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-muted">
            {t('scope')}
          </p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-btn border border-line px-4 font-semibold"
          disabled={requestsQuery.isFetching || mutation.isPending}
          onClick={() => void refresh()}
        >
          {t('refresh')}
        </button>
      </header>
      <p className="rounded-lg border border-line bg-sand-canvas p-4 text-sm leading-6">
        {t('boundary')}
      </p>
      {message && (
        <p role="status" className="rounded-lg border border-line bg-white p-4">
          {message}
        </p>
      )}
      {requestsQuery.isError && (
        <div
          role="alert"
          className="rounded-lg border border-line bg-white p-4"
        >
          <p>{t(requestsQuery.data ? 'stale' : 'sourceFailure')}</p>
          <p>{workflowError(requestsQuery.error)}</p>
        </div>
      )}
      {(!assignmentsQuery.isSuccess ||
        (assignments && assignments.length >= 100)) && (
        <p role="status" className="text-sm text-ink-muted">
          {t('assignmentUnknown')}{' '}
          <Button
            variant="secondary"
            disabled={assignmentsQuery.isFetching}
            onClick={() => void assignmentsQuery.refetch()}
          >
            {vt('m942087cc2d41')}
          </Button>
        </p>
      )}
      <section className="flex flex-col gap-4 rounded-card border border-line bg-white p-4 sm:p-5">
        <Field>
          <FieldLabel htmlFor="request-search">{t('search')}</FieldLabel>
          <input
            id="request-search"
            data-testid="request-search-input"
            className="min-h-11 w-full rounded-lg border border-line bg-white px-3"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </Field>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          value={filter}
          onValueChange={(value) => {
            if (value) {
              setFilter(value as Filter);
              setPage(1);
            }
          }}
          aria-label={t('title')}
          className="flex-wrap"
        >
          {filters.map((key) => (
            <ToggleGroupItem
              value={key}
              key={key}
              className="min-h-11"
              data-testid={`filter-tab-${key.toLowerCase()}`}
            >
              {t(key)} ·{' '}
              {requestsQuery.data
                ? rows.filter((row) => matches(row, key)).length
                : '—'}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {filteredActive && (
          <Button
            className="self-start"
            variant="secondary"
            data-testid="clear-filters-btn"
            onClick={() => {
              setFilter('ALL');
              setSearch('');
              setPage(1);
            }}
          >
            {t('clear')}
          </Button>
        )}
      </section>
      {requestsQuery.isPending ? (
        <p role="status" data-testid="requests-loading">
          {vt('medc0dca5ed7e')}
        </p>
      ) : !requestsQuery.data ? null : !displayed.length ? (
        <EmptyState
          title={t(filteredActive ? 'noResults' : 'empty')}
          description={t('scope')}
        />
      ) : (
        <ul
          data-testid="transport-requests-table"
          className="m-0 grid list-none gap-4 p-0 xl:grid-cols-2"
        >
          {displayed.map((request) => {
            const active = requestAssignments(request, assignments),
              state = stage(request),
              owned = request.ownerBusinessId === businessId,
              allowed = scopeAllowed(request),
              accept = canAct(request, 'accept'),
              decline = canAct(request, 'decline'),
              details = `/transport-requests/${encodeURIComponent(request.id)}`;
            return (
              <li
                key={request.id}
                data-testid={`request-row-${request.id}`}
                className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <h2 className="text-lg font-bold">
                    <Link className="text-rust underline" to={details}>
                      {request.displayRef || request.publicRef || t('unknown')}
                    </Link>
                  </h2>
                  <span className="rounded-lg border border-line px-3 py-1 text-sm font-semibold">
                    {t(
                      active.length && state === 'ACCEPTED'
                        ? 'ASSIGNED'
                        : state,
                    )}
                  </span>
                </div>
                <p className="text-sm text-ink-muted">
                  {t(
                    !allowed
                      ? 'foreign'
                      : request.ownershipKnown === false
                        ? 'unknown'
                        : owned
                          ? 'own'
                          : 'pool',
                  )}
                </p>
                <h3 className="text-base font-semibold break-words">
                  {request.routeSummary ||
                    [
                      request.origin?.locationName || t('unknown'),
                      request.destination?.locationName || t('unknown'),
                    ].join(' → ')}
                </h3>
                <RequestFacts request={request} />
                {request.rejectionReason && (
                  <p className="text-sm break-words whitespace-pre-wrap">
                    {t('reason')}: {request.rejectionReason}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line pt-4">
                  {active.length && allowed ? (
                    <Link
                      className="inline-flex min-h-11 items-center rounded-btn bg-rust px-4 font-semibold text-white"
                      to={`/assignments/${encodeURIComponent(active[0].id)}`}
                    >
                      {t('assignment')}
                    </Link>
                  ) : accept ? (
                    <Button
                      disabled={!fresh || mutation.isPending}
                      data-testid={`accept-${request.id}`}
                      onClick={(event) =>
                        open(request, 'accept', event.currentTarget)
                      }
                    >
                      {t('accept')}
                    </Button>
                  ) : (
                    <Link
                      className="inline-flex min-h-11 items-center rounded-btn bg-rust px-4 font-semibold text-white"
                      to={details}
                    >
                      {t(state === 'ACCEPTED' ? 'plan' : 'review')}
                    </Link>
                  )}
                  {decline && (
                    <Button
                      variant="secondary"
                      disabled={!fresh || mutation.isPending}
                      data-testid={`decline-${request.id}`}
                      onClick={(event) =>
                        open(request, 'decline', event.currentTarget)
                      }
                    >
                      {t('decline')}
                    </Button>
                  )}
                  {accept && (
                    <Link
                      className="inline-flex min-h-11 items-center text-rust underline"
                      to={details}
                    >
                      {t('review')}
                    </Link>
                  )}
                </div>
                {!request.ownerBusinessId &&
                  actionable(request, businessId) && (
                    <p className="text-sm text-ink-muted">{t('declinePool')}</p>
                  )}
              </li>
            );
          })}
        </ul>
      )}
      {requestsQuery.data && (
        <nav
          aria-label={t('title')}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-ink-muted">
            {t('page', { page: currentPage, pages, count: filtered.length })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              {vt('m525432ec085b')}
            </Button>
            <Button
              variant="secondary"
              disabled={currentPage === pages}
              onClick={() => setPage(currentPage + 1)}
            >
              {vt('mbcf0489a7b45')}
            </Button>
          </div>
        </nav>
      )}
      <details
        open={Boolean(poolRequestId || poolTripId)}
        className="rounded-card border border-line bg-white p-4"
      >
        <summary className="min-h-11 cursor-pointer font-semibold">
          {t('pooling')}
        </summary>
        <div className="flex flex-col gap-4 pt-4">
          <PoolInvitations businessId={businessId} userId={userId} />
          <ActivePooling
            businessId={businessId}
            userId={userId}
            initialRequestId={poolRequestId}
            initialTripId={poolTripId}
          />
        </div>
      </details>
      <Dialog
        open={Boolean(selection)}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setSelection(null);
        }}
      >
        <DialogContent
          aria-describedby="request-action-description"
          className="max-h-[90dvh] overflow-y-auto"
          showCloseButton={!mutation.isPending}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (trigger.current?.isConnected && !trigger.current.disabled)
              trigger.current.focus();
            else heading.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            if (mutation.isPending) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (mutation.isPending) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {t(selection?.action === 'accept' ? 'accept' : 'decline')}
            </DialogTitle>
            <DialogDescription id="request-action-description">
              {selected
                ? `${selected.displayRef || selected.publicRef} · ${selected.routeSummary}`
                : t('noLonger')}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <>
              <p className="font-semibold">
                {t(
                  selected.freightStatus === 'ACCEPTED'
                    ? 'fixed'
                    : 'freightUnknown',
                )}{' '}
                · {selected.formattedEstimate || t('unknown')}
              </p>
              <p className="text-sm leading-6">
                {t(
                  selection?.action === 'decline' ? 'declineHelp' : 'boundary',
                )}
              </p>
            </>
          )}
          {failure && (
            <div role="alert">
              <p>{workflowError(failure)}</p>
              <p>{t('reconcile')}</p>
            </div>
          )}
          {(!selected ||
            (selection && !canAct(selected, selection.action))) && (
            <p role="status">{t('noLonger')}</p>
          )}
          {selection?.action === 'decline' ? (
            <form onSubmit={submitDecline} noValidate>
              <FieldGroup>
                <Field data-invalid={Boolean(errors.reason)}>
                  <FieldLabel htmlFor="request-decline-reason">
                    {t('reason')}
                  </FieldLabel>
                  <textarea
                    id="request-decline-reason"
                    {...register('reason')}
                    rows={4}
                    maxLength={500}
                    disabled={mutation.isPending}
                    aria-describedby={
                      errors.reason ? 'request-reason-error' : undefined
                    }
                    aria-invalid={Boolean(errors.reason)}
                    className="w-full rounded-lg border border-line p-3"
                  />
                  <FieldError
                    id="request-reason-error"
                    errors={[errors.reason]}
                  />
                </Field>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={mutation.isPending}
                    onClick={() => setSelection(null)}
                  >
                    {t('cancel')}
                  </Button>
                  <Button
                    type="submit"
                    variant="destructive"
                    isLoading={mutation.isPending}
                    disabled={
                      !selected ||
                      !fresh ||
                      needsReconcile ||
                      !canAct(selected, 'decline')
                    }
                  >
                    {t('declineConfirm')}
                  </Button>
                </div>
              </FieldGroup>
            </form>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                disabled={mutation.isPending}
                onClick={() => setSelection(null)}
              >
                {t('cancel')}
              </Button>
              <Button
                isLoading={mutation.isPending}
                disabled={
                  !selected ||
                  !fresh ||
                  needsReconcile ||
                  !canAct(selected, 'accept')
                }
                onClick={() => void submit()}
              >
                {t('confirm')}
              </Button>
            </div>
          )}
          {needsReconcile && (
            <Button
              variant="secondary"
              disabled={requestsQuery.isFetching || mutation.isPending}
              onClick={() => void refresh()}
            >
              {t('refresh')}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export default TransportRequestsPage;
