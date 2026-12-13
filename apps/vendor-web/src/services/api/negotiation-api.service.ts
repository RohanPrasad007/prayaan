import { projectRfq } from '@/features/rfq/projection';
import { rfqInputLineMinor, rfqLineMinor } from '@/features/rfq/amounts';
import {
  assertVendorSession,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import {
  projectOffer,
  offerStatus,
} from '@/features/negotiations/offer-projection';
import {
  ApiError,
  vtFetch,
  generateIdempotencyKey,
  getActiveBusinessId,
  isValidUuid,
} from '@/lib/api-client';
import { minorToRupees, rupeesToMinor } from '@/lib/money-adapter';
import {
  NegotiationThread,
  CommercialOffer,
  ChatMessageItem,
  RequestForQuote,
  RFQBid,
  RFQQuote,
} from '@/types/negotiation';
import { SupportedUnit } from '@/lib/constants';
import type {
  CreateRFQParams,
  SubmitQuoteParams,
} from '@/types/service-contracts';
import {
  readNegotiatedCartItems,
  writeNegotiatedCartItems,
} from './negotiated-cart-storage';

function resolveBusinessId(explicitId?: string): string {
  return explicitId || getActiveBusinessId();
}
const bidAttempts = new Map<string, { key: string; validUntil: string }>();

const rfqUnitCodes: Record<string, string> = {
  Kilogram: 'KG',
  Tonne: 'TONNE',
  Litre: 'LITRE',
  Piece: 'PIECE',
  Bag: 'BAG',
  Box: 'BOX',
  Carton: 'CARTON',
};

function toRfqUnitCode(unit: string): string {
  const code = rfqUnitCodes[unit] || unit;
  if (
    ![
      'KG',
      'TONNE',
      'MT',
      'QUINTAL',
      'LITRE',
      'PIECE',
      'BAG',
      'BOX',
      'CARTON',
    ].includes(code)
  ) {
    throw new Error(`${unit} is not supported for RFQs yet.`);
  }
  return code;
}

function sanitizeMessageText(val: any): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'object') {
    if (typeof val.content === 'string') return val.content;
    if (typeof val.text === 'string') return val.text;
    if (typeof val.message === 'string') return val.message;
    try {
      return JSON.stringify(val);
    } catch {
      return '';
    }
  }
  return String(val);
}

function visibleBusinessName(value: unknown): string {
  return typeof value === 'string' && value.trim()
    ? value.trim()
    : 'Business name unavailable';
}

export const negotiationApiService = {
  async getNegotiations(vendorId?: string): Promise<NegotiationThread[]> {
    const businessId = resolveBusinessId(vendorId);
    if (!isValidUuid(businessId))
      throw Error(
        'Select an active business before loading trade conversations.',
      );
    const res = await vtFetch<unknown[]>('/api/v1/offers/mine', {
      params: { businessId },
    });
    if (!Array.isArray(res.data))
      throw Error('Trade conversations are incomplete.');
    return res.data.map((value) =>
      projectOffer(value as Record<string, unknown>),
    );
  },
  async getOfferNegotiation(offerId: string): Promise<NegotiationThread> {
    return this.getNegotiationById(offerId);
  },
  async getNegotiationById(id: string): Promise<NegotiationThread> {
    const result = await vtFetch<Record<string, unknown>>(
      `/api/v1/offers/${id}`,
      { cache: 'no-store' },
    );
    if (result.data?.id !== id)
      throw Error('The requested trade conversation could not be confirmed.');
    return projectOffer(result.data);
  },
  async createThread(params: {
    listingId: string;
    productTitle: string;
    sellerId: string;
    sellerName: string;
    originalListingAskingPrice: number;
    unit: SupportedUnit;
    buyerId?: string;
    buyerName?: string;
    proposedPricePerUnit: number;
    proposedQuantity: number;
    paymentTerms?: string;
    notes?: string;
  }): Promise<NegotiationThread> {
    const buyerId = resolveBusinessId(params.buyerId);
    if (!isValidUuid(buyerId))
      throw new Error(
        'Select an active buyer business before making an offer.',
      );
    if (buyerId === params.sellerId)
      throw new Error(
        'The selected business cannot make an offer on its own lot.',
      );
    const deadline = new Date(Date.now() + 7 * 86400000).toISOString();

    const res = await vtFetch<any>('/api/v1/offers', {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('off'),
      body: JSON.stringify({
        lotId: params.listingId,
        buyerBusinessId: buyerId,
        proposedByBusinessId: buyerId,
        validUntil: deadline,
        ...(params.notes?.trim() ? { message: params.notes.trim() } : {}),
        items: [
          {
            lotId: params.listingId,
            quantity: params.proposedQuantity,
            unitPriceMinor: rupeesToMinor(params.proposedPricePerUnit),
          },
        ],
      }),
    });
    if (!res.data?.id)
      throw new Error('The offer was not confirmed by the server.');
    try {
      return await this.getNegotiationById(res.data.id);
    } catch {
      // The create succeeded. A failed read must not invite a duplicate offer.
    }
    const createdAt = res.data.created_at || new Date().toISOString();
    return {
      id: res.data.id,
      listingId: res.data.lot_id || params.listingId,
      productTitle: params.productTitle,
      products: [
        {
          lotId: params.listingId,
          title: params.productTitle,
          unit: params.unit,
        },
      ],
      buyerId: res.data.buyer_business_id || buyerId,
      buyerName: visibleBusinessName(res.data.buyer_business_name),
      sellerId: res.data.seller_business_id || params.sellerId,
      sellerName: visibleBusinessName(res.data.seller_business_name),
      originalListingAskingPrice: params.originalListingAskingPrice,
      unit: params.unit,
      status: offerStatus(res.data.status),
      offers: [],
      messages: [],
      createdAt,
      updatedAt: res.data.updated_at || createdAt,
    };
  },

  async publishOffer(offerId: string): Promise<NegotiationThread> {
    if (!isValidUuid(offerId))
      throw new Error('This offer is not available on the connected server.');
    await vtFetch(`/api/v1/offers/${offerId}/publish`, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('publish-offer'),
    });
    return this.getNegotiationById(offerId);
  },

  async sendChatMessage(
    threadId: string,
    textOrPayload:
      | string
      | {
          text?: string;
          content?: string;
          senderRole?: 'buyer' | 'seller';
          senderName?: string;
          senderId?: string;
          businessId?: string;
        },
    senderRole: 'buyer' | 'seller' = 'buyer',
    _senderName?: string,
    senderBusinessId?: string,
  ): Promise<NegotiationThread> {
    if (!isValidUuid(threadId))
      throw new Error(
        'This negotiation is not available on the connected server.',
      );
    const thread = await this.getNegotiationById(threadId);
    if (!thread.messages) thread.messages = [];

    const isObj = typeof textOrPayload === 'object' && textOrPayload !== null;
    const rawText = isObj
      ? ((textOrPayload as any).text ?? (textOrPayload as any).content ?? '')
      : textOrPayload;
    const resolvedText = sanitizeMessageText(rawText);
    const resolvedRole = isObj
      ? (textOrPayload as any).senderRole || senderRole
      : senderRole;
    const candidateBizId =
      senderBusinessId ||
      (isObj ? (textOrPayload as any).businessId : undefined) ||
      (resolvedRole === 'seller' ? thread.sellerId : thread.buyerId) ||
      getActiveBusinessId();
    const resolvedBiz = resolveBusinessId(candidateBizId);

    const payload: { message: string; businessId?: string } = {
      message: resolvedText,
    };
    if (resolvedBiz && isValidUuid(resolvedBiz))
      payload.businessId = resolvedBiz;
    const res = await vtFetch<{
      id: string;
      sender_business_id: string;
      message: string;
      created_at: string;
    }>(`/api/v1/offers/${threadId}/messages`, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('msg'),
      body: JSON.stringify(payload),
    });
    const serverData = res.data;
    if (
      !serverData?.id ||
      !serverData?.sender_business_id ||
      !serverData?.created_at ||
      typeof serverData.message !== 'string' ||
      !serverData.message
    ) {
      throw new Error(
        'The message response was incomplete. Refresh this conversation before retrying.',
      );
    }
    const serverText = sanitizeMessageText(serverData.message);
    const newMsg: ChatMessageItem = {
      id: serverData.id,
      threadId,
      senderId: serverData.sender_business_id,
      senderRole:
        serverData.sender_business_id === thread.sellerId ? 'seller' : 'buyer',
      senderName:
        serverData.sender_business_id === thread.sellerId
          ? thread.sellerName
          : thread.buyerName,
      text: serverText,
      content: serverText,
      createdAt: serverData.created_at,
    };

    const tempIdx = thread.messages.findIndex(
      (m) => m.id.startsWith('temp-msg-') && m.text === resolvedText,
    );
    if (tempIdx >= 0) {
      thread.messages[tempIdx] = newMsg;
    } else {
      thread.messages.push(newMsg);
    }
    thread.updatedAt = serverData.created_at;

    return thread;
  },

  async submitOffer(
    threadId: string,
    offer: Omit<CommercialOffer, 'id' | 'threadId' | 'createdAt' | 'status'>,
    selectedBusinessId?: string,
  ): Promise<NegotiationThread> {
    const thread = await this.getNegotiationById(threadId);
    const actingBusinessId = selectedBusinessId || offer.senderId;
    if (
      !isValidUuid(actingBusinessId) ||
      actingBusinessId !== offer.senderId ||
      (actingBusinessId !== thread.buyerId &&
        actingBusinessId !== thread.sellerId)
    ) {
      throw new Error(
        'The selected business cannot respond to this offer. Refresh the conversation.',
      );
    }

    // Prepare note with delivery details if available
    const defaultNote = offer.items?.length
      ? `Counterproposal for ${offer.items.length} products; review the complete versioned item terms.`
      : `Proposed ₹${offer.proposedPricePerUnit.toLocaleString()} / ${offer.unit} for ${offer.proposedQuantity} ${offer.unit}.`;
    let messageText = offer.notes?.trim() || defaultNote;
    if (
      offer.proposedDeliveryLocation &&
      !messageText.includes(offer.proposedDeliveryLocation)
    ) {
      messageText += ` | Delivery: ${offer.proposedDeliveryLocation}`;
    }

    const lotId = thread.listingId;
    const expectedVersion = offer.expectedVersion ?? offer.version;
    if (expectedVersion !== undefined && expectedVersion !== thread.version)
      throw Error('Offer terms changed. Reload and review before submitting.');
    const items =
      offer.items ??
      (thread.products?.length === 1
        ? [
            {
              lotId,
              quantity: String(offer.proposedQuantity),
              unitPriceMinor: String(rupeesToMinor(offer.proposedPricePerUnit)),
            },
          ]
        : []);
    if (
      items.length < 1 ||
      items.length > 20 ||
      new Set(items.map((i) => i.lotId)).size !== items.length ||
      !items.some((i) => i.lotId === lotId)
    )
      throw Error(
        'A counteroffer must include every intended product and the original anchor exactly once.',
      );
    if (
      thread.currentItems?.length &&
      items.length !== thread.currentItems.length
    )
      throw Error(
        'Review all negotiated products; a counter cannot silently drop a line.',
      );
    if (!isValidUuid(threadId) || !isValidUuid(lotId)) {
      throw new Error(
        'This negotiation is not available on the connected server.',
      );
    }
    try {
      await vtFetch(`/api/v1/offers/${threadId}/respond`, {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('neg'),
        body: JSON.stringify({
          responseType: 'COUNTEROFFER',
          businessId: actingBusinessId,
          ...(expectedVersion === undefined ? {} : { expectedVersion }),
          message: messageText.slice(0, 1000),
          items: items.map((item) => {
            const price = Number(item.unitPriceMinor),
              quantity = Number(item.quantity);
            if (
              !isValidUuid(item.lotId) ||
              !Number.isSafeInteger(price) ||
              price < 0 ||
              !Number.isFinite(quantity) ||
              quantity <= 0
            )
              throw Error(
                'Counteroffer contains incomplete quantities or prices.',
              );
            return { lotId: item.lotId, quantity, unitPriceMinor: price };
          }),
        }),
      });
    } catch (err: any) {
      if (
        err?.status === 403 ||
        err?.code === 'FORBIDDEN' ||
        err?.message?.includes('Business access denied')
      ) {
        throw new Error(
          'Cannot counter your own offer. Please wait for the seller to respond, or withdraw your offer first.',
        );
      }
      throw err;
    }

    // Reflect the confirmed offer through the authoritative thread read.
    return this.getNegotiationById(threadId);
  },

  async submitCounterOffer(params: {
    threadId?: string;
    offerId?: string;
    lotId?: string;
    quantity: number;
    unitPriceRupees?: number;
    proposedPricePerUnit?: number;
    message?: string;
    notes?: string;
    paymentTerms?: string;
  }): Promise<void> {
    const targetOfferId = params.offerId || params.threadId;
    if (!targetOfferId) return;
    const price = params.unitPriceRupees ?? params.proposedPricePerUnit ?? 0;
    const thread = await this.getNegotiationById(targetOfferId);
    await this.submitOffer(targetOfferId, {
      senderId: getActiveBusinessId(),
      senderName: 'Buyer',
      senderRole: 'buyer',
      proposedPricePerUnit: price,
      proposedQuantity: params.quantity,
      unit: (thread.unit || 'Tonne') as SupportedUnit,
      paymentTerms:
        params.paymentTerms ||
        'Standard 20% advance simulation, 80% on verified delivery',
      notes: params.message || params.notes,
      validUntil: new Date(Date.now() + 7 * 86400000).toISOString(),
    });
  },

  async acceptOffer(
    offerId: string,
    offerIdOrConfirmationId?: string,
    confirmationId?: string,
    selectedBusinessId?: string,
    expectedVersion?: number,
  ): Promise<NegotiationThread> {
    const validConfirmationId =
      confirmationId && isValidUuid(confirmationId)
        ? confirmationId
        : offerIdOrConfirmationId && isValidUuid(offerIdOrConfirmationId)
          ? offerIdOrConfirmationId
          : undefined;

    const payload: Record<string, any> = {
      responseType: 'ACCEPT',
      businessId: selectedBusinessId || getActiveBusinessId(),
      ...(expectedVersion === undefined ? {} : { expectedVersion }),
    };
    if (validConfirmationId) {
      payload.confirmationId = validConfirmationId;
    }

    await vtFetch(`/api/v1/offers/${offerId}/respond`, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('acc'),
      body: JSON.stringify(payload),
    });

    return await this.getNegotiationById(offerId);
  },

  async rejectOffer(
    offerId: string,
    offerIdOrReason?: string,
    reason?: string,
    selectedBusinessId?: string,
    expectedVersion?: number,
  ): Promise<NegotiationThread> {
    const rawReason = reason || offerIdOrReason;
    const isMockOfferId =
      rawReason &&
      (rawReason.startsWith('off-') ||
        (!isValidUuid(rawReason) && rawReason.length > 20));
    const cleanReason = isMockOfferId ? undefined : rawReason;

    const payload: Record<string, any> = {
      responseType: 'REJECT',
      businessId: selectedBusinessId || getActiveBusinessId(),
      ...(expectedVersion === undefined ? {} : { expectedVersion }),
    };
    if (cleanReason) {
      payload.message = cleanReason;
    }

    await vtFetch(`/api/v1/offers/${offerId}/respond`, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('rej'),
      body: JSON.stringify(payload),
    });

    return await this.getNegotiationById(offerId);
  },

  async withdrawOffer(
    offerId: string,
    expectedVersion?: number,
  ): Promise<NegotiationThread> {
    if (!isValidUuid(offerId))
      throw new Error(
        'This negotiation is not available on the connected server.',
      );
    await vtFetch(`/api/v1/offers/${offerId}/withdraw`, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('wth'),
      body: JSON.stringify(
        expectedVersion === undefined ? {} : { expectedVersion },
      ),
    });

    return await this.getNegotiationById(offerId);
  },

  async convertOfferToCart(threadId: string): Promise<void> {
    const thread = await this.getNegotiationById(threadId);
    const terms = thread.acceptedTermsVersion;
    const buyerBusinessId = getActiveBusinessId();
    if (thread.buyerId !== buyerBusinessId)
      throw Error(
        'Select the buyer business that accepted this offer before checkout.',
      );
    if (
      thread.status !== 'accepted' ||
      !terms?.versionId ||
      !terms.items?.length
    )
      throw Error(
        'Only an exact accepted item snapshot can be converted. Reload or renegotiate incomplete legacy terms.',
      );
    const negotiated = terms.items.map((item) => {
      const unitPriceMinor = Number(item.unitPriceMinor),
        lineSubtotalMinor = Number(item.lineTotalMinor);
      if (
        !Number.isSafeInteger(unitPriceMinor) ||
        !Number.isSafeInteger(lineSubtotalMinor)
      )
        throw Error(
          'Use the direct accepted-agreement checkout for this amount.',
        );
      return {
        id: `cart-neg-${thread.id}-${item.lotId}`,
        listingId: item.lotId,
        offerId: thread.id,
        offerVersionId: terms.versionId,
        isNegotiated: true,
        sellerId: thread.sellerId,
        sellerBusinessName: thread.sellerName,
        title: item.title,
        commodity: item.title,
        originLocation: '',
        unit: item.unit,
        unitPrice: unitPriceMinor / 100,
        unitPriceMinor,
        quantity: Number(item.quantity),
        quantityText: item.quantity,
        minimumOrderQuantity: 0,
        availableQuantity: 0,
        lineSubtotal: lineSubtotalMinor / 100,
        lineSubtotalMinor,
      };
    });
    const list = readNegotiatedCartItems(buyerBusinessId).filter(
      (item) => item.offerId !== thread.id,
    );
    writeNegotiatedCartItems(buyerBusinessId, [...list, ...negotiated]);
  },
  async convertOfferToOrder(
    offerId: string,
    destination: { city: string },
  ): Promise<{ orderId: string }> {
    const res = await vtFetch<{ id: string }>(
      `/api/v1/offers/${offerId}/convert-to-order`,
      {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('cvo'),
        body: JSON.stringify({ destination }),
      },
    );
    return { orderId: res.data.id };
  },

  async markAdvancePaid(threadId: string): Promise<NegotiationThread> {
    return this.getNegotiationById(threadId);
  },

  async getRFQs(selectedBusinessId?: string): Promise<RequestForQuote[]> {
    const businessId = resolveBusinessId(selectedBusinessId);
    const lists = await Promise.allSettled([
      vtFetch<Array<{ id: string }>>('/api/v1/rfqs/open', {
        params: { businessId },
      }),
      vtFetch<Array<{ id: string }>>('/api/v1/rfqs/mine', {
        params: { businessId },
      }),
    ]);
    const unexpected = lists.find(
      (result) =>
        result.status === 'rejected' &&
        (!(result.reason instanceof ApiError) || result.reason.status !== 403),
    );
    if (unexpected?.status === 'rejected') throw unexpected.reason;
    const permitted = lists.filter(
      (
        result,
      ): result is PromiseFulfilledResult<{ data: Array<{ id: string }> }> =>
        result.status === 'fulfilled',
    );
    if (!permitted.length) throw new Error('This business cannot view RFQs.');
    const ids = [
      ...new Set(
        permitted.flatMap((result) => result.value.data.map((rfq) => rfq.id)),
      ),
    ];
    return Promise.all(ids.map((id) => this.getRFQById(id, true)));
  },

  async getRFQById(
    id: string,
    _allowMultiItemSummary = false,
  ): Promise<RequestForQuote> {
    const [res, bids] = await Promise.all([
      vtFetch<any>(`/api/v1/rfqs/${id}`),
      vtFetch<any[]>(`/api/v1/rfqs/${id}/bids`),
    ]);
    if (!Array.isArray(bids.data))
      throw new Error('RFQ quotations are unavailable.');
    if (res.data?.id !== id)
      throw new Error('RFQ identity does not match the requested record.');
    return projectRfq(res.data, bids.data);
  },

  async createRFQ(params: CreateRFQParams): Promise<RequestForQuote> {
    const bizId = resolveBusinessId(params.buyerId);
    const deadline = params.submissionDeadline.includes('T')
      ? params.submissionDeadline
      : new Date(`${params.submissionDeadline}T23:59:00+05:30`).toISOString();

    const res = await vtFetch<{ id: string }>('/api/v1/rfqs', {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('rfq'),
      body: JSON.stringify({
        buyerBusinessId: bizId,
        responseDueAt: deadline,
        ...(params.deliveryGate ? { destination: params.deliveryGate } : {}),
        items: [
          {
            title: params.commodity,
            quantity: params.targetQuantity,
            unitCode: toRfqUnitCode(params.unit),
            specifications: {
              variety: params.variety,
              deliveryDestination: params.deliveryDestination,
              targetFulfillmentDate: params.targetFulfillmentDate,
              preferredTerms: params.preferredTerms,
            },
          },
        ],
      }),
    });

    const published = await vtFetch<{ id: string; created_at: string }>(
      `/api/v1/rfqs/${res.data.id}/publish`,
      {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('publish-rfq'),
      },
    );
    return {
      id: published.data.id,
      buyerId: bizId,
      buyerBusinessName: params.buyerBusinessName,
      commodity: params.commodity,
      variety: params.variety,
      targetQuantity: params.targetQuantity,
      unit: toRfqUnitCode(params.unit),
      deliveryDestination: params.deliveryDestination,
      targetFulfillmentDate: params.targetFulfillmentDate,
      submissionDeadline: deadline,
      preferredTerms: params.preferredTerms,
      status: 'open',
      bids: [],
      createdAt: published.data.created_at,
      canConvertToOrder: false,
    };
  },

  async submitQuote(rfqId: string, params: SubmitQuoteParams): Promise<void> {
    const bizId = resolveBusinessId(params.sellerId);
    const generation = vendorSessionGeneration();
    const detail = await vtFetch<{
      buyer_business_id?: string;
      status?: string;
      items?: { id: string; quantity: string | number }[];
    }>(`/api/v1/rfqs/${rfqId}`);
    assertVendorSession(generation);
    const requested = detail.data.items;
    if (!requested?.length || requested.length > 50)
      throw new Error('RFQ items are unavailable. Refresh before quoting.');
    if (
      new Set(requested.map((item) => item.id)).size !== requested.length ||
      requested.some((item) => !item.id)
    )
      throw new Error('RFQ item identities are incomplete or duplicated.');
    for (const item of requested) rfqLineMinor('0', Number(item.quantity));
    if (detail.data.buyer_business_id === bizId)
      throw new Error('The buyer business cannot quote its own RFQ.');
    if (detail.data.status && detail.data.status !== 'OPEN')
      throw new Error('This RFQ is no longer open for quotations.');
    const proposed =
      params.items ??
      (requested.length === 1
        ? [
            {
              rfqItemId: requested[0].id,
              offeredQuantity: params.offeredQuantity,
              offeredPricePerUnit: params.offeredPricePerUnit,
            },
          ]
        : []);
    if (
      proposed.length !== requested.length ||
      new Set(proposed.map((i) => i.rfqItemId)).size !== requested.length
    )
      throw new Error('Quote every requested item exactly once.');
    if (
      !Number.isInteger(params.validityDays) ||
      params.validityDays < 1 ||
      params.validityDays > 89
    )
      throw new Error('Quotation validity must be 1–89 days.');
    let total = 0n;
    const items = requested.map((item) => {
      const line = proposed.find((i) => i.rfqItemId === item.id);
      if (!line || line.offeredQuantity > Number(item.quantity))
        throw new Error(
          'Quotation item or quantity changed. Refresh before quoting.',
        );
      total += BigInt(
        rfqInputLineMinor(line.offeredPricePerUnit, line.offeredQuantity),
      );
      return {
        rfqItemId: item.id,
        quantity: line.offeredQuantity,
        unitPriceMinor: rupeesToMinor(line.offeredPricePerUnit),
      };
    });
    if (total > 9_223_372_036_854_775_807n)
      throw new Error('Quotation total exceeds the supported amount.');
    const scope = JSON.stringify({
      generation,
      rfqId,
      bizId,
      items,
      origin: params.pickupGate,
      validityDays: params.validityDays,
    });
    let attempt = bidAttempts.get(scope);
    if (!attempt) {
      if (bidAttempts.size >= 100)
        throw new Error(
          'Too many unresolved quotation attempts. Reconcile existing quotations before continuing.',
        );
      attempt = {
        key: generateIdempotencyKey('bid'),
        validUntil: new Date(
          Date.now() + params.validityDays * 86400000,
        ).toISOString(),
      };
      bidAttempts.set(scope, attempt);
    }
    try {
      const result = await vtFetch<{ id: string }>(
        `/api/v1/rfqs/${rfqId}/bids`,
        {
          method: 'POST',
          idempotencyKey: attempt.key,
          body: JSON.stringify({
            sellerBusinessId: bizId,
            ...(params.pickupGate ? { origin: params.pickupGate } : {}),
            validUntil: attempt.validUntil,
            items,
          }),
        },
      );
      assertVendorSession(generation);
      if (!result.data?.id)
        throw new Error(
          'Quotation submission could not be confirmed. Reload your quotations before retrying.',
        );
      bidAttempts.delete(scope);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        ![408, 409, 429].includes(error.status)
      )
        bidAttempts.delete(scope);
      throw error;
    }
  },

  async acceptQuote(rfqId: string, bidId: string): Promise<void> {
    await vtFetch(`/api/v1/rfqs/${rfqId}/award`, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('awd'),
      body: JSON.stringify({ bidId }),
    });
  },

  async convertQuoteToCart(
    rfqId: string,
    bidId: string,
    destinationCity?: string,
  ): Promise<string> {
    const rfq = await this.getRFQById(rfqId);
    if (!rfq.canConvertToOrder || rfq.awardedBidId !== bidId) {
      throw new Error(
        'Only an awarded RFQ linked to a listing can become an order.',
      );
    }
    const city = destinationCity?.trim() || '';
    if (city.length < 2)
      throw new Error('Enter the delivery city before creating the order.');
    const res = await vtFetch<{ id: string }>(
      `/api/v1/rfqs/${rfqId}/convert-to-order`,
      {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('rfq-order'),
        body: JSON.stringify({ destination: { city } }),
      },
    );
    return res.data.id;
  },
};
