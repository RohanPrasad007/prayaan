'use client';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { negotiationService, orderService } from '@/services';
import type { NegotiatedItem, NegotiationThread } from '@/types/negotiation';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { subscribeToOfferChanges } from '../offer-realtime';
import {
  currentProposer,
  tradeGuidance,
  revisionLabel,
} from '../trade-guidance';
import { quantityUnits } from '@/lib/sale-units';
import { checkoutMoney } from '@/features/checkout/price-format';
import { NegotiatedOrderCheckout } from '@/features/checkout/components/negotiated-order-checkout';
import { TradeMandiReference } from '@/features/catalogue/components/trade-mandi-reference';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function TradeChatMessenger() {
  const vt = useWorkflowMessages();

  const { status, user } = useAuth(),
    { activeBusinessId } = useWorkspace();
  if (status !== 'authenticated' || !user?.id || !activeBusinessId)
    return <p>{vt('m7e079e3f45b6')}</p>;
  return (
    <ScopedMessenger
      key={`${user.id}:${activeBusinessId}`}
      viewer={user.id}
      businessId={activeBusinessId}
    />
  );
}
function ScopedMessenger({
  viewer,
  businessId,
}: {
  viewer: string;
  businessId: string;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const requestedOffer = useSearchParams().get('offer') ?? '';
  const [selected, setSelected] = useState(requestedOffer),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [showConversation, setShowConversation] = useState(Boolean(requestedOffer)),
    [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    if (requestedOffer) {
      setSelected(requestedOffer);
      setShowConversation(true);
    }
  }, [requestedOffer]);
  const frame = useRef<HTMLDivElement>(null);
  const [frameHeight, setFrameHeight] = useState<number>();
  useEffect(() => {
    const resize = () => {
      if (!frame.current) return;
      const viewport = window.visualViewport;
      const bottomNav = document.querySelector<HTMLElement>(
        'nav[aria-label="Mobile Navigation"]',
      );
      const inset = bottomNav?.getClientRects().length
        ? bottomNav.getBoundingClientRect().height
        : 0;
      const top = Math.max(
        0,
        frame.current.getBoundingClientRect().top - (viewport?.offsetTop ?? 0),
      );
      setFrameHeight(
        Math.max(
          220,
          (viewport?.height ?? window.innerHeight) - top - inset - 12,
        ),
      );
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, []);
  const query = useQuery({
    queryKey: vendorQueryKeys.tradeConversations(viewer, businessId),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    refetchInterval: 30000,
    queryFn: async () => {
      const [threads, orders] = await Promise.all([
        negotiationService.getNegotiations(businessId),
        orderService.getOrderSummaries(businessId).then(
          () => true,
          () => false,
        ),
      ]);
      return {
        threads: threads.filter(
          (t) => t.buyerId === businessId || t.sellerId === businessId,
        ),
        ordersAvailable: orders,
      };
    },
  });
  const threads = query.data?.threads ?? [],
    chosen = selected ? threads.find((t) => t.id === selected) : threads[0];
  // Pin the first selection once; inbox reordering must not replace an open draft.
  useEffect(() => {
    if (!selected && chosen) setSelected(chosen.id);
  }, [selected, chosen]);
  const visible = threads.filter(
    (t) =>
      `${t.productTitle} ${t.buyerName} ${t.sellerName} ${t.products?.map((p) => p.title).join(' ')}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'negotiating'
          ? ['open', 'countered', 'draft'].includes(t.status)
          : ['accepted', 'converted_to_order'].includes(t.status))),
  );
  return (
    <div
      ref={frame}
      style={frameHeight ? { height: frameHeight } : undefined}
      data-testid="trade-messenger"
      className="flex h-[calc(100dvh-12rem)] min-h-0 min-w-0 overflow-hidden rounded-xl border border-[#D7E4DC] bg-[#F0F5F2] shadow-sm"
    >
      <aside
        aria-label={vt('mf3ec58cbf1c5')}
        className={`${showConversation ? 'hidden md:flex' : 'flex'} min-h-0 w-full shrink-0 flex-col border-[#D7E4DC] bg-white md:w-72 md:border-r lg:w-80`}
      >
        <div className="shrink-0 space-y-2 border-b border-[#D7E4DC] p-3">
          <h1 className="text-base font-semibold text-[#104426]">
            {vt('mf3ec58cbf1c5')}
          </h1>
          <label htmlFor="trade-search" className="sr-only">
            {vt('m8abdf3b226e7')}
          </label>
          <Input
            id="trade-search"
            placeholder={vt('ma2c797872403')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <label htmlFor="trade-filter" className="sr-only">
            {vt('made62c7be102')}
          </label>
          <select
            id="trade-filter"
            className="h-8 w-full rounded border border-[#D7E4DC] bg-white px-2 text-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">{vt('mecf200f4c2e5')}</option>
            <option value="negotiating">{vt('m20760fecb284')}</option>
            <option value="locked">{vt('ma00fb0c50741')}</option>
          </select>
        </div>
        <div
          className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-2"
          role="region"
          aria-label={vt('m0187f74d3419')}
          tabIndex={0}
        >
          {query.isError ? (
            <div role="alert" className="space-y-2 p-2 text-sm">
              {vt('m82125e10adc0')} {workflowError(query.error.message)}
              <Button
                type="button"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                {vt('m8cfee63efc05')}
              </Button>
            </div>
          ) : query.isPending ? (
            <p role="status" className="p-3 text-sm">
              {vt('me5e80c354d4e')}
            </p>
          ) : !visible.length ? (
            <div className="space-y-2 p-3 text-sm">
              <p>
                {threads.length ? vt('mf337dbaa2727') : vt('m349e8668ef4c')}
              </p>
              {threads.length ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setFilter('all');
                  }}
                >
                  {vt('m7179ea0035fc')}{' '}
                </Button>
              ) : (
                <p className="text-xs text-[#526A5B]">{vt('m0b0aaf6eab25')} </p>
              )}
            </div>
          ) : (
            visible.map((t) => (
              <button
                key={t.id}
                id={`thread-${t.id}`}
                type="button"
                aria-pressed={t.id === chosen?.id}
                aria-controls="selected-trade-panel"
                className={`w-full rounded-lg border p-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165B33] ${t.id === chosen?.id ? 'border-[#165B33] bg-[#DCFCE7] text-[#104426]' : 'border-transparent bg-white text-[#112218] hover:bg-[#F0F5F2]'}`}
                onClick={() => {
                  setSelected(t.id);
                  setShowConversation(true);
                  requestAnimationFrame(() =>
                    document
                      .getElementById(`conversation-heading-${t.id}`)
                      ?.focus(),
                  );
                }}
              >
                <span className="block truncate font-semibold">
                  {businessId === t.buyerId ? t.sellerName : t.buyerName}
                </span>
                <span className="mt-1 block truncate text-xs">
                  {t.productTitle}
                </span>
                {t.products && t.products.length > 1 && (
                  <span className="text-xs">
                    +{t.products.length - 1} {vt('m0a3e27b8ca81')}{' '}
                  </span>
                )}
                <span className="text-xs">{tradeStatusLabel(t.status)}</span>
                <time
                  dateTime={t.updatedAt}
                  className="mt-1 block text-[11px] text-[#526A5B]"
                >
                  {tradeDate(t.updatedAt)}
                </time>
              </button>
            ))
          )}
        </div>
        {query.data && !query.data.ordersAvailable && (
          <div role="alert" className="shrink-0 border-t p-3 text-xs">
            {vt('m21c268c49ecb')}
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              {vt('m84f5ab9f387c')}
            </Button>
          </div>
        )}
      </aside>
      <div
        id="selected-trade-panel"
        className={`${showConversation ? 'flex' : 'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`}
      >
        {chosen ? (
          <Conversation
            key={chosen.id}
            summary={chosen}
            viewer={viewer}
            businessId={businessId}
            text={drafts[chosen.id] ?? ''}
            onTextChange={(value) =>
              setDrafts((previous) => ({ ...previous, [chosen.id]: value }))
            }
            onBack={() => {
              setShowConversation(false);
              requestAnimationFrame(() =>
                document.getElementById(`thread-${chosen.id}`)?.focus(),
              );
            }}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
            <p>{selected ? vt('m084a6dc0dfc4') : vt('mc79d762cdf0f')}</p>
            <Button
              type="button"
              className="md:hidden"
              onClick={() => setShowConversation(false)}
            >
              {vt('md456fc756644')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
function tradeDate(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    year: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}
function tradeStatusLabel(value: string) {
  return (
    (
      {
        draft: 'Draft',
        pending: 'Awaiting response',
        open: 'Open offer',
        countered: 'Counteroffer',
        accepted: 'Accepted',
        converted_to_order: 'Order created',
        closed_rejected: 'Rejected',
        rejected: 'Rejected',
        withdrawn: 'Withdrawn',
        expired: 'Expired',
        agreed: 'Agreed',
        unknown: 'Status unavailable',
      } as Record<string, string>
    )[value] ?? 'Status unavailable'
  );
}

function Conversation({
  summary,
  viewer,
  businessId,
  text,
  onTextChange,
  onBack,
}: {
  summary: NegotiationThread;
  viewer: string;
  businessId: string;
  text: string;
  onTextChange: (value: string) => void;
  onBack: () => void;
}) {
  const workflowText = useWorkflowPresentation();
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const router = useRouter(),
    client = useQueryClient(),
    alive = useRef({ active: true }),
    running = useRef(false);
  const setText = onTextChange;
  const [busy, setBusy] = useState(false),
    [details, setDetails] = useState(false),
    [mandiOpen, setMandiOpen] = useState(false),
    [newMessages, setNewMessages] = useState(false),
    [error, setError] = useState(''),
    [counter, setCounter] = useState(false),
    [checkout, setCheckout] = useState(false),
    [print, setPrint] = useState(false),
    [connected, setConnected] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    action: 'accept' | 'reject' | 'withdraw';
    version: number;
  } | null>(null);
  useEffect(() => {
    const life = alive.current;
    life.active = true;
    return () => {
      life.active = false;
    };
  }, []);
  const key = ['vendor', 'offer-detail', viewer, businessId, summary.id];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const value = await negotiationService.getNegotiationById(summary.id);
      if (
        value.id !== summary.id ||
        (value.buyerId !== businessId && value.sellerId !== businessId)
      )
        throw Error('Conversation is unavailable for the selected business.');
      return value;
    },
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchInterval: connected ? 60000 : 15000,
  });
  useEffect(() => {
    let disposed = false,
      stop: (() => void) | undefined;
    void subscribeToOfferChanges(
      summary.id,
      () => {
        if (!disposed)
          void client.invalidateQueries({
            queryKey: [
              'vendor',
              'offer-detail',
              viewer,
              businessId,
              summary.id,
            ],
          });
      },
      (value) => {
        if (!disposed) setConnected(value);
      },
    )
      .then((unsubscribe) => {
        if (disposed) unsubscribe();
        else stop = unsubscribe;
      })
      .catch(() => {
        /* Polling remains available when the private socket is unavailable. */
      });
    return () => {
      disposed = true;
      stop?.();
    };
  }, [summary.id, viewer, businessId, client]);
  const thread = query.isError ? summary : (query.data ?? summary);
  const fresh = Boolean(query.data && !query.isError && !query.isFetching),
    items = thread.currentItems ?? [];
  const open =
    ['open', 'countered'].includes(thread.status) &&
    (!thread.validUntil || Date.parse(thread.validUntil) > Date.now());
  const currentTotal =
    items.length && items.every((item) => /^\d+$/.test(item.lineTotalMinor))
      ? items
          .reduce((sum, item) => sum + BigInt(item.lineTotalMinor), 0n)
          .toString()
      : undefined;
  const version = thread.version,
    known = Number.isInteger(version) && Boolean(version);
  const proposer = currentProposer(thread);
  const guidance = tradeGuidance(thread, businessId);
  const draftRef = useRef(text);
  useEffect(() => {
    draftRef.current = text;
  }, [text]);
  const canRespond = open && Boolean(proposer) && proposer !== businessId,
    canWithdraw =
      ['open', 'countered', 'draft'].includes(thread.status) &&
      proposer === businessId;
  const complete =
    items.length > 0 && items.every((i) => i.unitSource !== 'unknown');
  const accepted =
    thread.status === 'accepted' || thread.status === 'converted_to_order';
  const messageLog = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const lastMessage = useRef<{ initialized: boolean; id?: string }>({
    initialized: false,
  });
  const newestMessage = thread.messages?.at(-1)?.id;
  const jumpToLatest = useCallback(() => {
    const log = messageLog.current;
    if (log) log.scrollTop = log.scrollHeight;
    nearBottom.current = true;
    setNewMessages(false);
  }, []);
  useEffect(() => {
    if (!query.data) return;
    const previous = lastMessage.current;
    if (!previous.initialized) {
      if (nearBottom.current && !draftRef.current.trim()) jumpToLatest();
      else if (newestMessage) setNewMessages(true);
    } else if (newestMessage !== previous.id) {
      if (nearBottom.current && !draftRef.current.trim()) jumpToLatest();
      else setNewMessages(true);
    }
    lastMessage.current = { initialized: true, id: newestMessage };
  }, [newestMessage, jumpToLatest, query.data]);
  const canMessage =
    accepted ||
    open ||
    (thread.status === 'draft' &&
      businessId === thread.sellerId &&
      (!thread.validUntil || Date.parse(thread.validUntil) > Date.now()));
  const refresh = async () => {
    const result = await query.refetch();
    void client.invalidateQueries({
      queryKey: vendorQueryKeys.tradeConversations(viewer, businessId),
    });
    return result;
  };
  const actionMutation = useMutation({
    mutationKey: [...key, 'write'],
    mutationFn: (work: () => Promise<NegotiationThread>) => work(),
    retry: false,
    networkMode: 'always',
  });
  const perform = async (
    work: () => Promise<NegotiationThread>,
    after?: () => void,
  ) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await actionMutation.mutateAsync(work);
      if (!alive.current.active) return;
      if (
        updated.id !== summary.id ||
        (updated.buyerId !== businessId && updated.sellerId !== businessId)
      )
        throw Error(
          'Action readback does not match this conversation. Refresh before retrying.',
        );
      client.setQueryData(key, updated);
      after?.();
      void client.invalidateQueries({
        queryKey: vendorQueryKeys.tradeConversations(viewer, businessId),
      });
    } catch (reason) {
      if (alive.current.active) {
        setError(
          reason instanceof Error
            ? reason.message
            : 'Action could not be confirmed. Refresh before another attempt.',
        );
        await refresh();
      }
    } finally {
      running.current = false;
      if (alive.current.active) setBusy(false);
    }
  };
  return (
    <section
      aria-label={vt('mf76221c75718')}
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F0F5F2]"
    >
      <header className="flex shrink-0 items-start justify-between gap-2 border-b border-[#D7E4DC] bg-white px-3 py-2">
        <div className="min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mb-1 h-7 px-1 md:hidden"
            onClick={onBack}
          >
            {vt('m118107434576')}
          </Button>
          <h2
            id={`conversation-heading-${thread.id}`}
            tabIndex={-1}
            className="truncate text-base font-semibold text-[#104426]"
          >
            {businessId === thread.buyerId
              ? thread.sellerName
              : thread.buyerName}
          </h2>
          <p className="truncate text-xs font-medium text-[#104426]">
            {thread.productTitle}
          </p>
          <p className="truncate text-xs text-[#526A5B] [@media(max-height:600px)]:hidden">
            {tradeStatusLabel(thread.status)} {vt('m8d8560f759ff')}{' '}
            {version ?? vt('mca1844969742')} ·{' '}
            {connected ? vt('m6a47ca403048') : vt('me1009b2df068')}
          </p>
          <button
            type="button"
            className="block text-left text-xs font-semibold text-[#165B33] underline underline-offset-2"
            onClick={() => {
              const log = messageLog.current;
              if (log) {
                log.scrollTop = 0;
                nearBottom.current = false;
              }
            }}
          >
            {accepted ? vt('mc0a8a2f3b522') : vt('mc825c429aafc')} · v
            {version ?? '?'} ·{' '}
            {(accepted ? thread.acceptedTermsVersion?.totalMinor : currentTotal)
              ? checkoutMoney(
                  (accepted
                    ? thread.acceptedTermsVersion?.totalMinor
                    : currentTotal)!,
                )
              : vt('ma7c004fab756')}
          </button>
          {thread.validUntil && (
            <p className="truncate text-xs text-[#526A5B] [@media(max-height:600px)]:hidden">
              {vt('m858617740511')} {tradeDate(thread.validUntil)}
            </p>
          )}
          <div className="hidden flex-wrap gap-x-3 text-xs text-[#526A5B] md:flex [@media(max-height:600px)]:!hidden">
            {thread.products?.slice(0, 2).map((p) => (
              <p key={p.lotId} className="max-w-full truncate">
                {p.title} · {p.unit}
              </p>
            ))}
            {(thread.products?.length ?? 0) > 2 && (
              <span>
                +{thread.products!.length - 2} {vt('m585127e79647')}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={vt('m889bdee49e27')}
            disabled={busy || query.isFetching}
            onClick={() => void refresh()}
          >
            <span className="hidden sm:inline">{vt('m889bdee49e27')}</span>
            <span className="sm:hidden">{vt('m0e9161011702')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDetails(true)}
          >
            {vt('m4ecbba81c545')}
          </Button>
        </div>
      </header>
      <div
        className={`shrink-0 border-b px-3 py-2 text-xs ${guidance.needsResponse ? 'border-green-200 bg-green-50' : 'border-[#D7E4DC] bg-white'}`}
        role="status"
      >
        <p className="font-semibold text-[#104426]">
          {workflowText(guidance.title)}
        </p>
        <p className="text-[#526A5B] [@media(max-height:600px)]:hidden">
          {workflowText(guidance.detail)}
        </p>
      </div>
      {query.isError && (
        <p role="alert" className="shrink-0 border-b bg-red-50 p-2 text-xs">
          {vt('ma34ca3af682b')} {workflowError(query.error.message)}{' '}
          {vt('mbb292bf241ad')}
        </p>
      )}
      {error && !counter && !confirmation && (
        <p role="alert" className="shrink-0 border-b bg-red-50 p-2 text-xs">
          {workflowError(error)}
        </p>
      )}
      <div
        ref={messageLog}
        role="log"
        aria-label={vt('m9e00e9d86561')}
        aria-live="polite"
        tabIndex={0}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
        onScroll={(event) => {
          const log = event.currentTarget;
          nearBottom.current =
            log.scrollHeight - log.scrollTop - log.clientHeight < 72;
          if (nearBottom.current) setNewMessages(false);
        }}
      >
        <section
          aria-label={accepted ? vt('m2380794783fc') : vt('m2fff592f05dd')}
          className="mx-auto max-w-2xl rounded-xl border border-[#D7E4DC] bg-white p-3 text-sm shadow-sm"
        >
          <h3 className="mb-2 font-semibold text-[#104426]">
            {accepted
              ? vt('m7ef5efb81b69')
              : thread.status === 'draft'
                ? vt('m4f2ef67a1142')
                : vt('m5af16a419ee7')}
          </h3>
          <OfferLines
            items={
              accepted ? (thread.acceptedTermsVersion?.items ?? []) : items
            }
            totalMinor={
              accepted ? thread.acceptedTermsVersion?.totalMinor : currentTotal
            }
          />
          {accepted && !thread.acceptedTermsVersion?.items?.length && (
            <p>{vt('m975fff6c6924')}</p>
          )}
          {accepted && (
            <p className="mt-2 text-xs text-[#526A5B]">
              {vt('m7c726cbdb419')}{' '}
              {thread.paymentStatus?.endsWith('_DEMO')
                ? vt('m363755f7a437', {
                    v0: thread.paymentStatus
                      .replace(/_DEMO$/, '')
                      .toLowerCase()
                      .replace(/_/g, ' '),
                  })
                : (thread.paymentStatus?.toLowerCase().replace(/_/g, ' ') ??
                  vt('mca1844969742'))}{' '}
              {vt('mca9a2d3fd8d6')}{' '}
              {thread.orderStatus?.toLowerCase().replace(/_/g, ' ') ??
                vt('m0544fc494dea')}
            </p>
          )}
          {open && (!known || !complete) && <p>{vt('mcdfc2fe072e0')}</p>}
          {!open && !accepted && thread.status !== 'draft' && (
            <p className="mt-2 text-xs">
              {vt('mf828a23d428b')}{' '}
              {tradeStatusLabel(thread.status).toLowerCase()}
              {vt('m2985e38e2249')}
            </p>
          )}
        </section>
        {!thread.messages?.length && (
          <p className="py-8 text-center text-sm text-[#526A5B]">
            {vt('m4e61f31de749')}
          </p>
        )}
        {thread.messages?.map((message) => {
          const own = message.senderId === businessId;
          return (
            <article
              key={message.id}
              data-sender={own ? 'own' : 'counterparty'}
              className={`w-fit max-w-[90%] rounded-xl border px-3 py-2 text-sm shadow-sm sm:max-w-[80%] ${own ? 'ml-auto border-[#BBDFC6] bg-[#DCFCE7] text-[#104426]' : 'mr-auto border-[#D7E4DC] bg-white text-[#112218]'}`}
            >
              {message.type === 'commercial_response' && (
                <p className="mb-1 text-[10px] font-semibold tracking-wide text-[#165B33] uppercase">
                  {vt('md647120cc0ce')}{' '}
                </p>
              )}
              <p className="mb-1 text-xs font-semibold break-words">
                {message.senderName}
                {own ? vt('mad008d841e87') : ''}
              </p>
              <p className="[overflow-wrap:anywhere] break-words whitespace-pre-wrap">
                {message.text ?? message.content}
              </p>
              <time
                dateTime={message.createdAt}
                className="mt-1 block text-[10px] text-[#526A5B]"
              >
                {tradeDate(message.createdAt)}
              </time>
            </article>
          );
        })}
      </div>
      <footer className="shrink-0 space-y-2 border-t border-[#D7E4DC] bg-white p-2 sm:p-3">
        {newMessages && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            onClick={jumpToLatest}
          >
            {vt('m7147c20be0c0')}
          </Button>
        )}
        <div
          role="group"
          aria-label={vt('m4e15e909af9b')}
          className="flex flex-wrap items-center gap-2"
        >
          {thread.status === 'draft' && businessId === thread.sellerId && (
            <Button
              type="button"
              size="sm"
              disabled={busy || !fresh}
              onClick={() =>
                void perform(() => negotiationService.publishOffer(thread.id))
              }
            >
              {vt('m63ce351fb5c0')}
            </Button>
          )}
          {canRespond && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={busy || !fresh || !known || !complete}
                variant="outline"
                className="h-11"
                onClick={() => setCounter(true)}
              >
                {vt('ma78cfdf4acfc')}{' '}
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-11"
                disabled={busy || !fresh || !known || !thread.termsAvailable}
                onClick={() =>
                  setConfirmation({ action: 'accept', version: version! })
                }
              >
                {vt('mc95a7cbbd84d')}{' '}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-11"
                disabled={busy || !fresh || !known}
                onClick={() =>
                  setConfirmation({ action: 'reject', version: version! })
                }
              >
                {vt('mbc5d6655f174')}
              </Button>
            </>
          )}
          {canWithdraw && (
            <>
              <span className="text-xs text-[#526A5B]">
                {vt('m90ed001d52fa')}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || !fresh || !known}
                onClick={() =>
                  setConfirmation({ action: 'withdraw', version: version! })
                }
              >
                {vt('m15c32a1f9f8d')}
              </Button>
            </>
          )}
          {accepted && (
            <>
              {thread.orderId ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => router.push(`/orders/${thread.orderId}`)}
                >
                  {vt('m45bf20b33411')}
                </Button>
              ) : (
                businessId === thread.buyerId && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      !fresh || !thread.acceptedTermsVersion?.items?.length
                    }
                    onClick={() => setCheckout(true)}
                  >
                    {vt('m47265ee16a3f')}{' '}
                  </Button>
                )
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPrint(true)}
              >
                {vt('ma40a7b1dd13d')}
              </Button>
            </>
          )}
        </div>
        <p className="text-[11px] text-[#526A5B] [@media(max-height:600px)]:hidden">
          {vt('m2ea15acf3519')}{' '}
        </p>
        <form
          aria-label={vt('mda8324e7ac13')}
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const submittedDraft = text;
            const content = submittedDraft.trim();
            if (!content || !fresh || busy || !canMessage) return;
            void perform(
              () =>
                negotiationService.sendChatMessage(
                  thread.id,
                  content,
                  businessId === thread.sellerId ? 'seller' : 'buyer',
                  undefined,
                  businessId,
                ),
              () => {
                if (draftRef.current === submittedDraft) {
                  setText('');
                  nearBottom.current = true;
                }
              },
            );
          }}
        >
          <div className="min-w-0 flex-1">
            <label className="sr-only" htmlFor={`message-${thread.id}`}>
              {vt('m2f77668a9dfb')}
            </label>
            <Textarea
              id={`message-${thread.id}`}
              rows={2}
              className="max-h-28 min-h-14 resize-none border-[#D7E4DC] text-sm"
              value={text}
              readOnly={!canMessage}
              maxLength={4000}
              placeholder={vt('m653028f0c3d3')}
              onChange={(event) => {
                draftRef.current = event.target.value;
                setText(event.target.value);
              }}
            />
          </div>
          <Button
            type="submit"
            className="h-14"
            aria-label={vt('m93a26b1eaff9')}
            disabled={busy || !fresh || !text.trim() || !canMessage}
          >
            {vt('m93a26b1eaff9')}
          </Button>
        </form>
      </footer>
      <Dialog open={details} onOpenChange={setDetails}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{vt('m4ecbba81c545')}</DialogTitle>
            <DialogDescription>{vt('m1a316bc50a9c')}</DialogDescription>
          </DialogHeader>
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer font-semibold">
              {vt('mbe868add823a')}
              {thread.offers.length})
            </summary>
            <div aria-label={vt('mdcef2718052d')} className="mt-3 space-y-3">
              {thread.offers.map((offer) => (
                <article key={offer.id} className="rounded border p-3 text-sm">
                  <h3 className="font-semibold">
                    {vt('m2e516d68f42f')} {offer.version ?? vt('mca1844969742')}{' '}
                    · {workflowText(revisionLabel(offer, thread))} ·{' '}
                    {offer.senderName}
                  </h3>
                  <p className="text-xs text-[#526A5B]">
                    {tradeDate(offer.createdAt)}
                  </p>
                  <OfferLines
                    items={offer.items ?? []}
                    totalMinor={offer.totalMinor}
                  />
                  {offer.notes && (
                    <p className="mt-2 whitespace-pre-wrap">{offer.notes}</p>
                  )}
                  {offer.items?.some(
                    (item) => item.unitSource !== 'snapshot',
                  ) && <p>{vt('me2c74c0ca267')}</p>}
                </article>
              ))}
              {!thread.offers.length && <p>{vt('m824ac356f17b')}</p>}
            </div>
          </details>
          <details
            className="rounded-lg border p-3"
            onToggle={(event) => setMandiOpen(event.currentTarget.open)}
          >
            <summary className="cursor-pointer font-semibold">
              {vt('m0ca3fe055fcc')}
            </summary>
            {mandiOpen &&
              (thread.products ?? []).map((product) => (
                <TradeMandiReference
                  key={product.lotId}
                  contextId={`offer:${thread.id}:${product.lotId}`}
                  lotId={product.lotId}
                  unit={product.unit}
                />
              ))}
          </details>
          <details className="rounded-lg border p-3 text-sm">
            <summary className="cursor-pointer font-semibold">
              {vt('mfd558d10b2b1')}
            </summary>
            <div className="mt-3 space-y-2 break-words">
              <p>
                {vt('m2e203f5f805c')}{' '}
                {thread.acceptedTermsVersion?.versionId ??
                  thread.acceptedVersionId ??
                  vt('m8ba391628be0')}
              </p>
              <p>
                {vt('m7c726cbdb419')}{' '}
                {thread.paymentStatus ?? vt('mca1844969742')}{' '}
                {vt('mca9a2d3fd8d6')}{' '}
                {thread.orderStatus ?? vt('m0544fc494dea')}
              </p>
              {thread.advancePaymentRecord ? (
                <p>
                  {thread.advancePaymentRecord.simulated
                    ? vt('m21c0f3b40386')
                    : vt('m90e6f4d3921f')}{' '}
                  · {thread.advancePaymentRecord.status} ·{' '}
                  {checkoutMoney(thread.advancePaymentRecord.amountMinor)}{' '}
                  {vt('m6ffe52325529')}{' '}
                  {thread.advancePaymentRecord.reference ?? vt('mca1844969742')}
                  {vt('m6e4390e0d54f')}
                </p>
              ) : (
                <p>{vt('ma862b638d06f')}</p>
              )}
              <p>{vt('md85c2a7e0ac0')}</p>
            </div>
          </details>
        </DialogContent>
      </Dialog>
      {counter && (
        <CounterTerms
          error={workflowError(error)}
          key={`${thread.id}:counter`}
          thread={thread}
          businessId={businessId}
          busy={busy}
          onClose={() => setCounter(false)}
          onSubmit={(offer) =>
            perform(
              () =>
                negotiationService.submitOffer(thread.id, offer, businessId),
              () => setCounter(false),
            )
          }
        />
      )}
      <Dialog
        open={Boolean(confirmation)}
        onOpenChange={(value) => {
          if (!value && !busy) setConfirmation(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {confirmation?.action === 'accept'
                ? vt('me13fe16b5ef1')
                : confirmation?.action === 'reject'
                  ? vt('mbc5d6655f174')
                  : vt('m15c32a1f9f8d')}
            </DialogTitle>
            <DialogDescription>{vt('m5908e9c65416')}</DialogDescription>
          </DialogHeader>
          <OfferLines items={items} />
          {error && <p role="alert">{workflowError(error)}</p>}
          {confirmation?.version !== thread.version && (
            <p role="alert">{vt('ma58e0f3f4103')}</p>
          )}
          <Button
            type="button"
            disabled={
              busy ||
              !fresh ||
              confirmation?.version !== thread.version ||
              (confirmation?.action === 'withdraw' ? !canWithdraw : !canRespond)
            }
            onClick={() => {
              const action = confirmation;
              if (!action) return;
              void perform(
                () =>
                  action.action === 'accept'
                    ? negotiationService.acceptOffer(
                        thread.id,
                        undefined,
                        undefined,
                        businessId,
                        action.version,
                      )
                    : action.action === 'reject'
                      ? negotiationService.rejectOffer(
                          thread.id,
                          undefined,
                          undefined,
                          businessId,
                          action.version,
                        )
                      : negotiationService.withdrawOffer(
                          thread.id,
                          action.version,
                        ),
                () => setConfirmation(null),
              );
            }}
          >
            {confirmation?.action === 'accept'
              ? vt('me13fe16b5ef1')
              : confirmation?.action === 'reject'
                ? vt('mbc5d6655f174')
                : vt('m15c32a1f9f8d')}
          </Button>
        </DialogContent>
      </Dialog>
      <NegotiatedOrderCheckout
        agreementId={thread.id}
        businessId={businessId}
        open={checkout}
        onOpenChange={setCheckout}
      />
      <Dialog open={print} onOpenChange={setPrint}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{vt('m444f754865ab')}</DialogTitle>
            <DialogDescription>{vt('macc800b76d19')}</DialogDescription>
          </DialogHeader>
          <p>
            {vt('mead0a1f8a3d5')} {thread.buyerName} {vt('m8f0a182a7506')}{' '}
            {thread.sellerName} {vt('m45ead434f573')}{' '}
            {thread.acceptedTermsVersion?.versionId ?? vt('mca1844969742')}
          </p>
          <OfferLines
            items={thread.acceptedTermsVersion?.items ?? []}
            totalMinor={thread.acceptedTermsVersion?.totalMinor}
          />
          <p>{vt('me258bf4b86a4')}</p>
          <Button type="button" onClick={() => window.print()}>
            {vt('m7b0328fd67b6')}
          </Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
export function OfferLines({
  items,
  totalMinor,
}: {
  items: NegotiatedItem[];
  totalMinor?: string | number;
}) {
  const vt = useWorkflowMessages();

  return (
    <div className="flex min-w-0 flex-col gap-2 [overflow-wrap:anywhere] break-words">
      {!items.length ? (
        <p>{vt('mdaeea427c7bd')}</p>
      ) : (
        items.map((item) => (
          <div key={item.lotId} className="rounded border p-2">
            <p>
              {item.title} · {item.quantity} {item.unit}
            </p>
            <p>
              {checkoutMoney(item.unitPriceMinor)} {vt('mb427c3dec904')}{' '}
              {item.unit} {vt('m4f0bbfe363cf')}{' '}
              {checkoutMoney(item.lineTotalMinor)}
            </p>
            <small>
              {vt('m8a0fdc5434e0')}{' '}
              {item.unitSource === 'snapshot'
                ? vt('me9880e60ff63')
                : item.unitSource === 'current'
                  ? vt('m9113ae1ea34c')
                  : vt('mba691ba042bc')}
            </small>
          </div>
        ))
      )}
      {totalMinor !== undefined && /^\d+$/.test(String(totalMinor)) && (
        <p>
          {vt('me3d442e3d51e')} {checkoutMoney(String(totalMinor))}
          {vt('m8c9b43a1b3df')}
        </p>
      )}
    </div>
  );
}
export function counterPriceMinor(value: string): string {
  if (!/^(0|[1-9]\d{0,13})(\.\d{1,2})?$/.test(value))
    throw Error('Enter a nonnegative price with at most two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (result > BigInt(Number.MAX_SAFE_INTEGER))
    throw Error('Price exceeds the supported amount.');
  return result.toString();
}
const counterSchema = z.object({
  items: z
    .array(
      z.object({
        lotId: z.string().min(1),
        quantity: z.string().refine((q) => {
          try {
            return quantityUnits(q) > 0n && quantityUnits(q) <= 10000000000000n;
          } catch {
            return false;
          }
        }, 'Enter a positive quantity, up to four decimal places.'),
        price: z.string().refine((p) => {
          try {
            counterPriceMinor(p);
            return true;
          } catch {
            return false;
          }
        }, 'Enter a valid price with up to two decimal places.'),
      }),
    )
    .min(1)
    .max(20),
  notes: z.string().trim().max(1000),
});
function CounterTerms({
  error,
  thread,
  businessId,
  busy,
  onClose,
  onSubmit,
}: {
  error: string;
  thread: NegotiationThread;
  businessId: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (
    offer: Parameters<typeof negotiationService.submitOffer>[1],
  ) => Promise<void>;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [original] = useState(() => ({
    version: thread.version,
    items: thread.currentItems ?? [],
    proposer: thread.proposerBusinessId,
  }));
  const form = useForm<z.infer<typeof counterSchema>>({
    resolver: zodResolver(counterSchema),
    defaultValues: {
      items: original.items.map((i) => ({
        lotId: i.lotId,
        quantity: i.quantity,
        price: `${BigInt(i.unitPriceMinor) / 100n}.${String(BigInt(i.unitPriceMinor) % 100n).padStart(2, '0')}`,
      })),
      notes: '',
    },
  });
  const stale =
    thread.version !== original.version ||
    thread.proposerBusinessId !== original.proposer ||
    !['open', 'countered'].includes(thread.status);
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value && !busy) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vt('mb7ab9f923ef7')}</DialogTitle>
          <DialogDescription>{vt('m13888fddfdd0')}</DialogDescription>
        </DialogHeader>
        <form
          aria-label={vt('m0bfa650e96e3')}
          onSubmit={(e) => {
            if (stale) {
              e.preventDefault();
              return;
            }
            void form.handleSubmit(async (values) => {
              const items = values.items.map((i, index) => ({
                ...original.items[index],
                lotId: i.lotId,
                quantity: i.quantity,
                unitPriceMinor: counterPriceMinor(i.price),
                lineTotalMinor: (
                  (BigInt(counterPriceMinor(i.price)) *
                    quantityUnits(i.quantity) +
                    5000n) /
                  10000n
                ).toString(),
              }));
              await onSubmit({
                items,
                expectedVersion: original.version,
                senderId: businessId,
                senderName:
                  businessId === thread.sellerId
                    ? thread.sellerName
                    : thread.buyerName,
                senderRole: businessId === thread.sellerId ? 'seller' : 'buyer',
                proposedPricePerUnit: 0,
                proposedQuantity: 0,
                unit: 'Multiple product units',
                paymentTerms:
                  'Payment policy is confirmed on the priced order.',
                validUntil: thread.validUntil ?? '',
                notes: values.notes,
              });
            })(e);
          }}
          className="flex flex-col gap-3"
        >
          {original.items.map((item, index) => (
            <fieldset key={item.lotId} className="rounded border p-3">
              <legend>
                {item.title} · {item.unit}
              </legend>
              <input type="hidden" {...form.register(`items.${index}.lotId`)} />
              <label htmlFor={`counter-qty-${index}`}>
                {vt('m4f403e43a257')} {item.title} ({item.unit})
              </label>
              <Input
                id={`counter-qty-${index}`}
                inputMode="decimal"
                {...form.register(`items.${index}.quantity`)}
                disabled={busy || stale}
              />
              <label htmlFor={`counter-price-${index}`}>
                {vt('m31d88b6b98b1')} {item.title} (₹/{item.unit})
              </label>
              <Input
                id={`counter-price-${index}`}
                inputMode="decimal"
                {...form.register(`items.${index}.price`)}
                disabled={busy || stale}
              />
              {(form.formState.errors.items?.[index]?.quantity ||
                form.formState.errors.items?.[index]?.price) && (
                <p role="alert">{vt('m93c389fa79e4')}</p>
              )}
            </fieldset>
          ))}
          <label htmlFor="counter-notes">{vt('me6dd09970559')}</label>
          <Textarea
            id="counter-notes"
            {...form.register('notes')}
            maxLength={1000}
            disabled={busy || stale}
          />
          {stale && <p role="alert">{vt('ma00fe6b2655d')}</p>}
          {error && <p role="alert">{workflowError(error)}</p>}
          <Button
            type="submit"
            disabled={
              busy || stale || !original.version || !original.items.length
            }
          >
            {vt('m5f5713e09604')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
