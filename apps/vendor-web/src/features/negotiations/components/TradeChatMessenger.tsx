'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { negotiationService, orderService } from '@/services';
import type { NegotiatedItem, NegotiationThread } from '@/types/negotiation';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { subscribeToOfferChanges } from '../offer-realtime';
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

export function TradeChatMessenger() {
  const { status, user } = useAuth(),
    { activeBusinessId } = useWorkspace();
  if (status !== 'authenticated' || !user?.id || !activeBusinessId)
    return (
      <p>Sign in and select a Vendor business to view trade conversations.</p>
    );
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
  const [selected, setSelected] = useState(''),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [showConversation, setShowConversation] = useState(false),
    [drafts, setDrafts] = useState<Record<string, string>>({});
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
        aria-label="Trade conversations"
        className={`${showConversation ? 'hidden md:flex' : 'flex'} min-h-0 w-full shrink-0 flex-col border-[#D7E4DC] bg-white md:w-72 md:border-r lg:w-80`}
      >
        <div className="shrink-0 space-y-2 border-b border-[#D7E4DC] p-3">
          <h1 className="text-base font-semibold text-[#104426]">
            Trade conversations
          </h1>
          <label htmlFor="trade-search" className="sr-only">
            Search conversations
          </label>
          <Input
            id="trade-search"
            placeholder="Search people or products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <label htmlFor="trade-filter" className="sr-only">
            Conversation status
          </label>
          <select
            id="trade-filter"
            className="h-8 w-full rounded border border-[#D7E4DC] bg-white px-2 text-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All conversations</option>
            <option value="negotiating">Negotiating</option>
            <option value="locked">Accepted</option>
          </select>
        </div>
        <div
          className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-2"
          role="region"
          aria-label="Conversation list"
          tabIndex={0}
        >
          {query.isError ? (
            <div role="alert" className="space-y-2 p-2 text-sm">
              Could not load trade conversations. {query.error.message}
              <Button
                type="button"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                Retry conversations
              </Button>
            </div>
          ) : query.isPending ? (
            <p role="status" className="p-3 text-sm">
              Loading discussions…
            </p>
          ) : !visible.length ? (
            <p className="p-3 text-sm">No discussions match criteria.</p>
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
                    +{t.products.length - 1} products{' '}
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
            Optional order status could not be loaded. Payment and conversion
            must use a fresh server read.
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              Retry order status
            </Button>
          </div>
        )}
      </aside>
      <div
        id="selected-trade-panel"
        className={`${showConversation ? 'flex' : 'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`}
      >
        {chosen && !query.isError ? (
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
            <p>
              {selected
                ? 'This conversation is no longer available. Choose another discussion.'
                : 'Select a conversation.'}
            </p>
            <Button
              type="button"
              className="md:hidden"
              onClick={() => setShowConversation(false)}
            >
              Back to conversations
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
    items = thread.currentItems ?? [],
    latest = thread.offers.at(-1);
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
  const proposer = thread.proposerBusinessId ?? latest?.senderId;
  const canRespond = open && proposer !== businessId,
    canWithdraw =
      ['open', 'countered', 'draft'].includes(thread.status) &&
      proposer === businessId;
  const complete =
    items.length > 0 && items.every((i) => i.unitSource !== 'unknown');
  const accepted =
    thread.status === 'accepted' || thread.status === 'converted_to_order';
  const messageLog = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const lastMessage = useRef<string | undefined>(undefined);
  const newestMessage = thread.messages?.at(-1)?.id;
  const jumpToLatest = useCallback(() => {
    const log = messageLog.current;
    if (log) log.scrollTop = log.scrollHeight;
    nearBottom.current = true;
    setNewMessages(false);
  }, []);
  useEffect(() => {
    if (newestMessage === lastMessage.current) return;
    if (nearBottom.current || lastMessage.current === undefined) jumpToLatest();
    else setNewMessages(true);
    lastMessage.current = newestMessage;
  }, [newestMessage, jumpToLatest]);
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
      aria-label="Selected trade conversation"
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
            ← Conversations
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
          <p className="truncate text-xs text-[#526A5B]">
            {tradeStatusLabel(thread.status)} · Revision{' '}
            {version ?? 'Unavailable'} ·{' '}
            {connected ? 'Live updates connected' : 'Polling for updates'}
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
            {accepted ? 'View accepted terms' : 'View current terms'} ·{' '}
            {currentTotal
              ? checkoutMoney(
                  accepted
                    ? (thread.acceptedTermsVersion?.totalMinor ?? currentTotal)
                    : currentTotal,
                )
              : 'Total unavailable'}
          </button>
          {thread.validUntil && (
            <p className="truncate text-xs text-[#526A5B] [@media(max-height:600px)]:hidden">
              Terms expire: {tradeDate(thread.validUntil)}
            </p>
          )}
          <div className="flex flex-wrap gap-x-3 text-xs text-[#526A5B] [@media(max-height:600px)]:hidden">
            {thread.products?.slice(0, 2).map((p) => (
              <p key={p.lotId} className="max-w-full truncate">
                {p.title} · {p.unit}
              </p>
            ))}
            {(thread.products?.length ?? 0) > 2 && (
              <span>+{thread.products!.length - 2} more products in terms</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label="Refresh conversation"
            disabled={busy || query.isFetching}
            onClick={() => void refresh()}
          >
            <span className="hidden sm:inline">Refresh conversation</span>
            <span className="sm:hidden">Refresh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDetails(true)}
          >
            Trade details
          </Button>
        </div>
      </header>
      {query.isError && (
        <p role="alert" className="shrink-0 border-b bg-red-50 p-2 text-xs">
          Current conversation could not be confirmed. {query.error.message}{' '}
          Actions are disabled until refresh succeeds.
        </p>
      )}
      {error && !counter && !confirmation && (
        <p role="alert" className="shrink-0 border-b bg-red-50 p-2 text-xs">
          {error}
        </p>
      )}
      <div
        ref={messageLog}
        role="log"
        aria-label="Trade messages"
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
          aria-label={
            accepted ? 'Accepted commercial terms' : 'Current commercial terms'
          }
          className="mx-auto max-w-2xl rounded-xl border border-[#D7E4DC] bg-white p-3 text-sm shadow-sm"
        >
          <h3 className="mb-2 font-semibold text-[#104426]">
            {accepted
              ? 'Terms Locked'
              : thread.status === 'draft'
                ? 'Seller draft — not published'
                : 'Current offer'}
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
            <p>
              The exact accepted unit/item snapshot is unavailable. Existing
              orders remain viewable; a new conversion requires complete
              authoritative terms.
            </p>
          )}
          {accepted && (
            <p className="mt-2 text-xs text-[#526A5B]">
              Payment state:{' '}
              {thread.paymentStatus?.endsWith('_DEMO')
                ? `Simulated payment: ${thread.paymentStatus
                    .replace(/_DEMO$/, '')
                    .toLowerCase()
                    .replace(/_/g, ' ')}`
                : (thread.paymentStatus?.toLowerCase().replace(/_/g, ' ') ??
                  'Unavailable')}{' '}
              · Order state:{' '}
              {thread.orderStatus?.toLowerCase().replace(/_/g, ' ') ??
                'No linked order'}
            </p>
          )}
          {open && (!known || !complete) && (
            <p>
              Complete versioned product terms are unavailable. Refresh or
              create a new offer; no unit price, quantity or tonne unit is
              inferred.
            </p>
          )}
          {!open && !accepted && thread.status !== 'draft' && (
            <p className="mt-2 text-xs">
              This offer is {tradeStatusLabel(thread.status).toLowerCase()}.
              Message history remains available; this state does not accept new
              messages.
            </p>
          )}
        </section>
        {!thread.messages?.length && (
          <p className="py-8 text-center text-sm text-[#526A5B]">
            No messages yet. Discuss the products or delivery details below.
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
              <p className="mb-1 text-xs font-semibold break-words">
                {message.senderName}
                {own ? ' · You' : ''}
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
            New messages · Jump to latest
          </Button>
        )}
        <div
          role="group"
          aria-label="Current trade actions"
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
              Publish offer to buyer
            </Button>
          )}
          {canRespond && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={busy || !fresh || !known || !complete}
                onClick={() => setCounter(true)}
              >
                Counter Offer
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy || !fresh || !known || !thread.termsAvailable}
                onClick={() =>
                  setConfirmation({ action: 'accept', version: version! })
                }
              >
                Accept &amp; Lock Deal
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || !fresh || !known}
                onClick={() =>
                  setConfirmation({ action: 'reject', version: version! })
                }
              >
                Reject Offer
              </Button>
            </>
          )}
          {canWithdraw && (
            <>
              <span className="text-xs text-[#526A5B]">Offer Sent</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || !fresh || !known}
                onClick={() =>
                  setConfirmation({ action: 'withdraw', version: version! })
                }
              >
                Withdraw Offer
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
                  View existing order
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
                    Proceed to Freight &amp; Cart — confirm delivery gate
                  </Button>
                )
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPrint(true)}
              >
                View commercial terms note
              </Button>
            </>
          )}
        </div>
        <form
          aria-label="Message composer"
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const content = text.trim();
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
                setText('');
                nearBottom.current = true;
              },
            );
          }}
        >
          <div className="min-w-0 flex-1">
            <label className="sr-only" htmlFor={`message-${thread.id}`}>
              Message
            </label>
            <Textarea
              id={`message-${thread.id}`}
              rows={2}
              className="max-h-28 min-h-14 resize-none border-[#D7E4DC] text-sm"
              value={text}
              readOnly={!canMessage}
              maxLength={4000}
              placeholder="Discuss quality, lot dispatch, or logistics terms..."
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="h-14"
            disabled={busy || !fresh || !text.trim() || !canMessage}
          >
            Send message
          </Button>
        </form>
      </footer>
      <Dialog open={details} onOpenChange={setDetails}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Trade details</DialogTitle>
            <DialogDescription>
              Revision history and optional references. Reference prices never
              change your agreed terms.
            </DialogDescription>
          </DialogHeader>
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer font-semibold">
              Terms revision history ({thread.offers.length})
            </summary>
            <div aria-label="Terms revision history" className="mt-3 space-y-3">
              {thread.offers.map((offer) => (
                <article key={offer.id} className="rounded border p-3 text-sm">
                  <h3 className="font-semibold">
                    Revision {offer.version ?? 'Unavailable'} ·{' '}
                    {tradeStatusLabel(offer.status)} · {offer.senderName}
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
                  ) && (
                    <p>
                      Older terms do not have a complete recorded sale unit.
                      Review new terms before accepting.
                    </p>
                  )}
                </article>
              ))}
              {!thread.offers.length && <p>No earlier revisions.</p>}
            </div>
          </details>
          <details
            className="rounded-lg border p-3"
            onToggle={(event) => setMandiOpen(event.currentTarget.open)}
          >
            <summary className="cursor-pointer font-semibold">
              Mandi price reference · optional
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
              Payment record and technical details
            </summary>
            <div className="mt-3 space-y-2 break-words">
              <p>
                Accepted record:{' '}
                {thread.acceptedTermsVersion?.versionId ??
                  thread.acceptedVersionId ??
                  'Not accepted'}
              </p>
              <p>
                Payment state: {thread.paymentStatus ?? 'Unavailable'} · Order
                state: {thread.orderStatus ?? 'No linked order'}
              </p>
              {thread.advancePaymentRecord ? (
                <p>
                  {thread.advancePaymentRecord.simulated
                    ? 'Simulated payment receipt'
                    : 'Recorded payment receipt'}{' '}
                  · {thread.advancePaymentRecord.status} ·{' '}
                  {checkoutMoney(thread.advancePaymentRecord.amountMinor)} ·
                  Reference{' '}
                  {thread.advancePaymentRecord.reference ?? 'Unavailable'}. This
                  does not prove bank credit or escrow.
                </p>
              ) : (
                <p>No confirmed payment receipt is available.</p>
              )}
              <p>
                Each product keeps its own sale unit, quantity and price.
                Payment records are server-reported; simulated receipts are not
                bank settlement, escrow custody or official verification.
              </p>
            </div>
          </details>
        </DialogContent>
      </Dialog>
      {counter && (
        <CounterTerms
          error={error}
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
                ? 'Accept & Lock Deal'
                : confirmation?.action === 'reject'
                  ? 'Reject Offer'
                  : 'Withdraw Offer'}
            </DialogTitle>
            <DialogDescription>
              Review this exact revision. No payment, official verification or
              bank transfer is made by this action.
            </DialogDescription>
          </DialogHeader>
          <OfferLines items={items} />
          {error && <p role="alert">{error}</p>}
          {confirmation?.version !== thread.version && (
            <p role="alert">
              Terms changed. Close this confirmation and explicitly review the
              new revision.
            </p>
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
              ? 'Accept & Lock Deal'
              : confirmation?.action === 'reject'
                ? 'Reject Offer'
                : 'Withdraw Offer'}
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
            <DialogTitle>Commercial terms note</DialogTitle>
            <DialogDescription>
              Accepted trade record only. This is not an issuer tax invoice,
              government document, escrow guarantee or payment receipt.
            </DialogDescription>
          </DialogHeader>
          <p>
            Buyer: {thread.buyerName} · Seller: {thread.sellerName} · Accepted
            version {thread.acceptedTermsVersion?.versionId ?? 'Unavailable'}
          </p>
          <OfferLines
            items={thread.acceptedTermsVersion?.items ?? []}
            totalMinor={thread.acceptedTermsVersion?.totalMinor}
          />
          <p>
            View the order’s document packet for actual available issuer
            documents.
          </p>
          <Button type="button" onClick={() => window.print()}>
            Print terms note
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
  return (
    <div className="flex min-w-0 flex-col gap-2 [overflow-wrap:anywhere] break-words">
      {!items.length ? (
        <p>Exact per-product terms unavailable.</p>
      ) : (
        items.map((item) => (
          <div key={item.lotId} className="rounded border p-2">
            <p>
              {item.title} · {item.quantity} {item.unit}
            </p>
            <p>
              {checkoutMoney(item.unitPriceMinor)} per {item.unit} · Line total{' '}
              {checkoutMoney(item.lineTotalMinor)}
            </p>
            <small>
              Sale unit:{' '}
              {item.unitSource === 'snapshot'
                ? 'recorded with this offer'
                : item.unitSource === 'current'
                  ? 'current listing only; review before accepting'
                  : 'unavailable'}
            </small>
          </div>
        ))
      )}
      {totalMinor !== undefined && /^\d+$/.test(String(totalMinor)) && (
        <p>
          Goods total: {checkoutMoney(String(totalMinor))}; freight and advance
          are confirmed separately on the priced order.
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
          <DialogTitle>Counter every negotiated product</DialogTitle>
          <DialogDescription>
            All intended products remain in the response. Sale units are
            read-only; review current declarations explicitly. This does not
            reserve stock.
          </DialogDescription>
        </DialogHeader>
        <form
          aria-label="Counteroffer terms"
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
                Quantity · {item.title} ({item.unit})
              </label>
              <Input
                id={`counter-qty-${index}`}
                inputMode="decimal"
                {...form.register(`items.${index}.quantity`)}
                disabled={busy || stale}
              />
              <label htmlFor={`counter-price-${index}`}>
                Unit price · {item.title} (₹/{item.unit})
              </label>
              <Input
                id={`counter-price-${index}`}
                inputMode="decimal"
                {...form.register(`items.${index}.price`)}
                disabled={busy || stale}
              />
              {(form.formState.errors.items?.[index]?.quantity ||
                form.formState.errors.items?.[index]?.price) && (
                <p role="alert">
                  Enter valid quantity and price; no line is dropped.
                </p>
              )}
            </fieldset>
          ))}
          <label htmlFor="counter-notes">Counteroffer note</label>
          <Textarea
            id="counter-notes"
            {...form.register('notes')}
            maxLength={1000}
            disabled={busy || stale}
          />
          {stale && (
            <p role="alert">
              Offer changed while editing. Close, refresh and review the new
              revision; this draft was not silently rebased.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <Button
            type="submit"
            disabled={
              busy || stale || !original.version || !original.items.length
            }
          >
            Send Counter Terms
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
