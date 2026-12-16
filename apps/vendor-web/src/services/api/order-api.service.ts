import { normalizeDeliveryCodeState } from '@/features/orders/delivery-code-state';
import {
  normalizeFreightView,
  acceptedLandedTotal,
} from '@/features/orders/freight-view';
import { paymentSummarySchema } from '@/features/orders/payment-summary';
import { projectedConsignmentTrip } from '@/features/orders/receipt-trip';
import { assignmentView } from '@/features/orders/assignment';
import {
  vtFetch,
  generateIdempotencyKey,
  getActiveBusinessId,
  isValidUuid,
  ApiError,
} from '@/lib/api-client';
import { minorToRupees } from '@/lib/money-adapter';
import { AggregateOrder, SupplierConsignment } from '@/types/order';
import { CreateOrderParams } from '@/types/service-contracts';
import { APP_CONFIG } from '@/lib/constants';
import type { OrderPaymentRecord, PaymentMethodType } from '@/types/payment';
import { removeNegotiatedCartItems } from './negotiated-cart-storage';
import type {
  VendorCheckoutFreightPreview,
  VendorCheckoutFreightRequest,
  VendorPaymentReadiness,
} from '@vt/api-contract';
import { snapshotSchema, type ContactInput } from '@/features/contacts/service';

import {
  checkoutAttemptKey,
  finishCheckoutRequest,
  rememberCheckoutOrder,
} from './checkout-attempts';
function checkoutRequest(params: CreateOrderParams) {
  return {
    buyerBusinessId: resolveBuyerId(params.buyerId),
    items: params.cart.items.map((i) => ({
      lotId: i.listingId,
      quantity: i.quantity,
    })),
    destination: params.destination.pin ?? {
      city: params.destination.city.trim(),
      address: params.destination.address.trim(),
    },
    ...(params.destination.deliveryContact
      ? { deliveryContact: params.destination.deliveryContact }
      : {}),
  };
}

function confirmedPayment(
  raw: any,
  orderId: string,
  purpose: OrderPaymentRecord['purpose'],
): OrderPaymentRecord | undefined {
  if (
    !raw ||
    raw.demo === false ||
    raw.status !== 'SUCCEEDED_DEMO' ||
    !raw.id ||
    !raw.transaction_reference ||
    raw.amount_minor == null ||
    storedMinor(raw.amount_minor) === undefined
  )
    return undefined;
  const method = String(raw.method || '')
    .replace(/_SIMULATED$/, '')
    .toLowerCase();
  if (!(['upi', 'neft', 'rtgs'] as string[]).includes(method)) return undefined;
  return {
    id: raw.id,
    orderId,
    purpose,
    amount: minorToRupees(raw.amount_minor),
    amountMinor: storedMinor(raw.amount_minor),
    currency: 'INR',
    method: method as PaymentMethodType,
    status: 'simulated_success',
    disclaimer: APP_CONFIG.simulatedPaymentDisclaimer,
    transactionReference: raw.transaction_reference,
    paidAt: raw.created_at,
    notes: 'Simulated payment confirmed by the API',
  };
}

function resolveBuyerId(explicitId?: string): string {
  return explicitId || getActiveBusinessId();
}

async function listVisibleOrders(
  vendorId?: string,
  isBuyerOnly?: boolean,
): Promise<any[]> {
  const buyerBusinessId =
    isBuyerOnly && vendorId && isValidUuid(vendorId) ? vendorId : undefined;
  const res = await vtFetch<{ buyerOrders: any[]; sellerOrders: any[] }>(
    '/api/v1/orders',
    {
      params: {
        ...(buyerBusinessId ? { buyerBusinessId } : {}),
        ...(vendorId && isValidUuid(vendorId) ? { businessId: vendorId } : {}),
      },
    },
  );
  const unique = new Map<string, any>();
  for (const order of [
    ...(res.data?.buyerOrders || []),
    ...(res.data?.sellerOrders || []),
  ]) {
    if (order?.id && !unique.has(order.id)) unique.set(order.id, order);
  }
  return [...unique.values()];
}

function storedMinor(value: unknown): string | undefined {
  if (typeof value === 'number' && !Number.isSafeInteger(value))
    return undefined;
  return value != null && /^\d+$/.test(String(value))
    ? String(value)
    : undefined;
}
export const orderApiService = {
  async convertAgreementToOrder(
    agreementId: string,
    destination: { locationId: string; version: number },
    deliveryContact?: ContactInput,
  ): Promise<string> {
    const options = {
      method: 'POST',
      idempotencyKey: await checkoutAttemptKey({
        agreementId,
        destination,
        ...(deliveryContact ? { deliveryContact } : {}),
      }),
      body: JSON.stringify({
        destination,
        ...(deliveryContact ? { deliveryContact } : {}),
      }),
    };
    let result;
    try {
      result = await vtFetch<{ id: string }>(
        `/api/v1/offers/${agreementId}/convert-to-order`,
        options,
      );
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
      result = await vtFetch<{ id: string }>(
        `/api/v1/rfqs/${agreementId}/convert-to-order`,
        options,
      );
    }
    if (!result.data.id)
      throw Error(
        'Order conversion returned no order ID. Reload the agreement before retrying.',
      );
    return result.data.id;
  },
  async finishCheckoutAttempt(params: CreateOrderParams) {
    await finishCheckoutRequest(checkoutRequest(params));
  },
  async previewFreight(
    input: VendorCheckoutFreightRequest,
  ): Promise<VendorCheckoutFreightPreview> {
    return (
      await vtFetch<VendorCheckoutFreightPreview>(
        '/api/v1/checkout/freight-preview',
        { method: 'POST', body: JSON.stringify(input) },
      )
    ).data;
  },
  async paymentReadiness(orderId: string): Promise<VendorPaymentReadiness> {
    return (
      await vtFetch<VendorPaymentReadiness>(
        `/api/v1/orders/${orderId}/payment-readiness`,
        { cache: 'no-store' },
      )
    ).data;
  },
  async findNegotiatedOrder(
    agreementId: string,
    buyerBusinessId: string,
  ): Promise<{ orderId: string; orderRef: string; status: string } | null> {
    const response = await vtFetch<{
      orderId: string;
      orderRef: string;
      status: string;
    } | null>('/api/v1/orders/negotiated-checkout', {
      params: { agreementId, buyerBusinessId },
      cache: 'no-store',
    });
    return response.data;
  },
  async createOrder(params: {
    deliveryContact?: ContactInput;
    buyerBusinessId: string;
    items: Array<{ lotId: string; quantity: number }>;
    destination:
      | { city: string; state?: string; address?: string }
      | { locationId: string; version: number };
  }): Promise<{ orderId: string }> {
    const buyerBusinessId = resolveBuyerId(params.buyerBusinessId);
    const body = {
      buyerBusinessId,
      items: params.items,
      destination: params.destination,
      ...(params.deliveryContact
        ? { deliveryContact: params.deliveryContact }
        : {}),
    };
    const submittedKey = await checkoutAttemptKey(body);
    const res = await vtFetch<{ id: string }>('/api/v1/orders', {
      method: 'POST',
      idempotencyKey: submittedKey,
      body: JSON.stringify(body),
    });

    await rememberCheckoutOrder(body, res.data.id, submittedKey);
    return { orderId: res.data.id };
  },

  async createOrderFromCart(
    params: CreateOrderParams,
  ): Promise<AggregateOrder> {
    const buyerId = resolveBuyerId(params.buyerId);
    const destination = params.destination.pin ?? {
      city: params.destination.city.trim(),
      address: params.destination.address.trim(),
    };

    // Check if this cart includes an agreed negotiated offer
    const negotiatedItems = params.cart.items.filter(
      (item) => item.offerId || item.isNegotiated,
    );
    if (negotiatedItems.length) {
      if (params.cart.items.length !== 1 || negotiatedItems.length !== 1) {
        throw new Error(
          'Checkout negotiated offers separately from other cart items.',
        );
      }
      const negotiatedItem = negotiatedItems[0];
      if (!negotiatedItem.offerId || !isValidUuid(negotiatedItem.offerId)) {
        throw new Error(
          'This negotiated offer has no valid server reference. Remove it and reopen the accepted offer.',
        );
      }

      let convertedOrderId: string;
      try {
        const res = await vtFetch<{ id: string; conversionReused?: boolean }>(
          `/api/v1/offers/${negotiatedItem.offerId}/convert-to-order`,
          {
            method: 'POST',
            idempotencyKey: generateIdempotencyKey('cvo'),
            body: JSON.stringify({
              destination,
              ...(params.destination.deliveryContact
                ? { deliveryContact: params.destination.deliveryContact }
                : {}),
            }),
          },
        );
        if (!res.data?.id)
          throw new Error('Offer conversion returned no order ID.');
        if (res.data.conversionReused)
          throw new ApiError(
            409,
            'NEGOTIATED_ORDER_EXISTS',
            'This agreement already has an order. Open it to continue.',
            { orderId: res.data.id },
          );
        convertedOrderId = res.data.id;
      } catch (err: any) {
        if (err?.status !== 404) throw err;
        const rfqRes = await vtFetch<{
          id: string;
          conversionReused?: boolean;
        }>(`/api/v1/rfqs/${negotiatedItem.offerId}/convert-to-order`, {
          method: 'POST',
          idempotencyKey: generateIdempotencyKey('cvo-rfq'),
          body: JSON.stringify({
            destination,
            ...(params.destination.deliveryContact
              ? { deliveryContact: params.destination.deliveryContact }
              : {}),
          }),
        });
        if (!rfqRes.data?.id)
          throw new Error('RFQ conversion returned no order ID.');
        if (rfqRes.data.conversionReused)
          throw new ApiError(
            409,
            'NEGOTIATED_ORDER_EXISTS',
            'This agreement already has an order. Open it to continue.',
            { orderId: rfqRes.data.id },
          );
        convertedOrderId = rfqRes.data.id;
      }

      const convertedOrder = await this.getOrderById(convertedOrderId);
      removeNegotiatedCartItems(buyerId, [negotiatedItem.offerId]);

      return convertedOrder;
    }

    const items = params.cart.items.map((i) => ({
      lotId: i.listingId,
      quantity: i.quantity,
    }));

    const res = await this.createOrder({
      buyerBusinessId: buyerId,
      items,
      destination,
      deliveryContact: params.destination.deliveryContact,
    });

    return this.getOrderById(res.orderId);
  },

  /** Bounded role-specific read for Dashboard and Orders; summaries never masquerade as hydrated cargo. */
  async getDashboardOrders(
    businessId: string,
    mode: 'BUYER' | 'SELLER',
    options: { page?: number } = {},
  ): Promise<{
    orders: AggregateOrder[];
    unavailableCount: number;
    hasMore: boolean;
    page: number;
    totalCount: number;
    limitReached: boolean;
    unavailableOrders: Array<{ id: string; reference: string }>;
  }> {
    if (!isValidUuid(businessId))
      throw Error('Select a business before loading dashboard work.');
    const response = await vtFetch<{
      buyerOrders: Array<{
        id: string;
        public_ref?: string;
        placed_at?: string;
        created_at?: string;
      }>;
      sellerOrders: Array<{
        id: string;
        public_ref?: string;
        placed_at?: string;
        created_at?: string;
      }>;
    }>('/api/v1/orders', { params: { businessId } });
    const rows =
      mode === 'BUYER'
        ? response.data?.buyerOrders
        : response.data?.sellerOrders;
    if (
      !Array.isArray(rows) ||
      rows.some((row) => !row || !isValidUuid(row.id))
    )
      throw Error('Order summaries are incomplete.');
    const time = (row: (typeof rows)[number]) => {
      const parsed = Date.parse(row.placed_at || row.created_at || '');
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const unique = [...new Map(rows.map((row) => [row.id, row])).values()].sort(
      (a, b) => time(b) - time(a) || a.id.localeCompare(b.id),
    );
    const requested =
      Number.isInteger(options.page) && options.page! > 0 ? options.page! : 1;
    const page = Math.min(
      requested,
      Math.max(1, Math.ceil(unique.length / 15)),
    );
    const selected = unique.slice((page - 1) * 15, page * 15);
    const reads = await Promise.allSettled(
      selected.map(async (row) => {
        const order = await this.getOrderById(row.id, businessId);
        if (
          order.orderId !== row.id ||
          (mode === 'BUYER'
            ? order.buyerId !== businessId
            : !order.consignments.some(
                (cargo) => cargo.supplierId === businessId,
              ))
        )
          throw Error('Order details do not match this workspace.');
        return order;
      }),
    );
    return {
      orders: reads.flatMap((read) =>
        read.status === 'fulfilled' ? [read.value] : [],
      ),
      unavailableCount: reads.filter((read) => read.status === 'rejected')
        .length,
      hasMore: unique.length > page * 15,
      page,
      totalCount: unique.length,
      limitReached: rows.length >= 100,
      unavailableOrders: reads.flatMap((read, index) =>
        read.status === 'rejected'
          ? [
              {
                id: selected[index].id,
                reference: selected[index].public_ref || selected[index].id,
              },
            ]
          : [],
      ),
    };
  },

  async getOrders(
    vendorId?: string,
    isBuyerOnly?: boolean,
  ): Promise<AggregateOrder[]> {
    const businessId = vendorId || getActiveBusinessId();
    const uniqueOrders = await listVisibleOrders(businessId, isBuyerOnly);

    // Hydrate the most recent orders in parallel with full items & consignment details
    const hydrated = await Promise.all(
      uniqueOrders.slice(0, 15).map(async (o) => {
        if (o.orderId && o.consignments) {
          return o as AggregateOrder;
        }
        try {
          return await this.getOrderById(o.id, businessId);
        } catch {
          return this.adaptBackendOrder(o, businessId);
        }
      }),
    );

    const rest = uniqueOrders.slice(15).map((o) => {
      if (o.orderId && o.consignments) return o as AggregateOrder;
      return this.adaptBackendOrder(o, businessId);
    });
    return [...hydrated, ...rest];
  },

  async getOrderSummaries(vendorId?: string): Promise<AggregateOrder[]> {
    // Negotiations need order status and links, not a detail request per order.
    const businessId = vendorId || getActiveBusinessId();
    const orders = await listVisibleOrders(businessId);
    return orders.map((order) => this.adaptBackendOrder(order, businessId));
  },

  async getOrderById(
    orderId: string,
    selectedBusinessId?: string,
  ): Promise<AggregateOrder> {
    const businessId = selectedBusinessId || getActiveBusinessId();
    const res = await vtFetch<any>(`/api/v1/orders/${orderId}`, {
      params: isValidUuid(businessId) ? { businessId } : undefined,
    });
    const adapted = this.adaptBackendOrder(res.data, businessId);
    return adapted;
  },

  async reorder(
    orderId: string,
    buyerBusinessId: string,
  ): Promise<{ cartId: string; addedLotIds: string[] }> {
    if (!isValidUuid(buyerBusinessId))
      throw Error('Select the original Buyer business before reordering.');
    const result = await vtFetch<{ cartId: string; addedLotIds: string[] }>(
      `/api/v1/cart/reorder/${orderId}`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ buyerBusinessId }),
      },
    );
    if (!result.data?.cartId || !Array.isArray(result.data.addedLotIds))
      throw Error(
        'Reorder outcome could not be confirmed. Review the cart before retrying.',
      );
    return result.data;
  },

  async cancelOrder(
    orderId: string,
    reason: string = 'Buyer requested cancellation',
  ): Promise<AggregateOrder> {
    const order = await this.getOrderById(orderId);
    // The API cancels consignments individually. Surface a failed transition
    // so the caller can reload and see which consignments were confirmed.
    for (const csg of order.consignments) {
      if (csg.status !== 'cancelled' && csg.status !== 'delivered') {
        await vtFetch(`/api/v1/consignments/${csg.consignmentId}/cancel`, {
          method: 'POST',
          idempotencyKey: generateIdempotencyKey('ccl'),
          body: JSON.stringify({ reason }),
        });
      }
    }
    return this.getOrderById(orderId);
  },

  async selfDispatchConsignment(params: {
    consignmentId: string;
    vehicleRegistration: string;
    driverName: string;
    driverPhoneE164: string;
  }): Promise<any> {
    const formattedPhone = params.driverPhoneE164.startsWith('+')
      ? params.driverPhoneE164
      : `+91${params.driverPhoneE164.replace(/\D/g, '')}`;
    const formattedReg = params.vehicleRegistration
      .toUpperCase()
      .replace(/\s+/g, '');

    const res = await vtFetch<any>(
      `/api/v1/consignments/${params.consignmentId}/self-dispatch`,
      {
        method: 'POST',
        idempotencyKey: generateIdempotencyKey('self_disp'),
        body: JSON.stringify({
          vehicleRegistration: formattedReg,
          driverName: params.driverName.trim(),
          driverPhoneE164: formattedPhone,
        }),
      },
    );
    return res.data;
  },

  async markConsignmentReady(
    consignmentId: string,
    details: {
      weightKg: number;
      volumeM3: number;
      packageCount: number;
      packageEquivalent: number;
      requiredBodyType?: string;
      requiresRefrigeration?: boolean;
      isHazmat?: boolean;
      maxPackageLengthM?: number;
    },
  ): Promise<any> {
    const payload = {
      weightKg: details.weightKg,
      volumeM3: details.volumeM3,
      packageCount: details.packageCount,
      packageEquivalent: details.packageEquivalent,
      requiredBodyType: details.requiredBodyType,
      requiresRefrigeration: details.requiresRefrigeration,
      isHazmat: details.isHazmat,
      maxPackageLengthM: details.maxPackageLengthM,
    };
    const res = await vtFetch<any>(
      `/api/v1/consignments/${encodeURIComponent(consignmentId)}/ready`,
      { method: 'POST', body: JSON.stringify(payload) },
    );
    return res.data;
  },

  async generatePickupCode(consignmentId: string): Promise<{
    challengeId: string;
    tripId: string;
    code: string;
    expiresInSeconds: number;
  }> {
    const res = await vtFetch<{
      challengeId: string;
      tripId: string;
      code: string;
      expiresInSeconds: number;
    }>(
      `/api/v1/consignments/${encodeURIComponent(consignmentId)}/pickup-code`,
      {
        method: 'POST',
      },
    );
    if (
      !/^\d{6}$/.test(res.data?.code || '') ||
      !res.data?.challengeId ||
      !res.data?.tripId ||
      !Number.isFinite(res.data.expiresInSeconds) ||
      res.data.expiresInSeconds <= 0 ||
      res.data.expiresInSeconds > 300
    ) {
      throw new Error('Pickup code response is incomplete');
    }
    return res.data;
  },

  adaptBackendOrder(o: any, businessId?: string): AggregateOrder {
    const financialScope =
      o.financialScope === 'BUYER_ORDER' &&
      (!businessId || businessId === o.buyer_business_id)
        ? 'BUYER_ORDER'
        : o.financialScope === 'SELLER_GOODS'
          ? 'SELLER_GOODS'
          : 'UNKNOWN';
    const rawConsignments = Array.isArray(o.consignments) ? o.consignments : [];
    const rawItems: any[] = Array.isArray(o.items) ? o.items : [];

    const rawDispatch = o.seller_dispatch || o.sellerDispatch;

    const adaptedItems = rawItems.map((item: any, index: number) => {
      const qty = parseFloat(String(item.quantity || '1')) || 1;
      const unitPriceMinor = item.unit_price_minor ?? item.unitPriceMinor;
      const unitPriceFromMinor =
        unitPriceMinor != null ? minorToRupees(unitPriceMinor) : 0;
      const rawUnitPrice = Number(item.pricePerUnit || item.unitPrice || 0);
      const unitPrice =
        unitPriceFromMinor > 0 ? unitPriceFromMinor : rawUnitPrice;

      const lineTotalMinor = item.line_total_minor ?? item.lineTotalMinor;
      const subFromMinor =
        lineTotalMinor != null ? minorToRupees(lineTotalMinor) : 0;
      const rawSub = Number(item.subtotal || item.lineSubtotal || 0);
      const lineSubtotal =
        subFromMinor > 0 ? subFromMinor : rawSub > 0 ? rawSub : unitPrice * qty;

      const resolvedUnitPrice =
        unitPrice > 0
          ? unitPrice
          : qty > 0
            ? Math.round(lineSubtotal / qty)
            : 0;

      return {
        id: item.id || `item-${index}`,
        listingId: item.lot_id || item.listingId,
        packingProfiles: item.packing_profiles ?? [],
        unitsPerPackSnapshot: item.units_per_pack_snapshot ?? null,
        quantityText: item.quantity == null ? undefined : String(item.quantity),
        unitPriceMinor: storedMinor(
          item.unit_price_minor ?? item.unitPriceMinor,
        ),
        lineTotalMinor: storedMinor(
          item.line_total_minor ?? item.lineTotalMinor,
        ),
        productTitle:
          item.title_snapshot ||
          item.title ||
          item.productTitle ||
          'Wholesale Commodity Lot',
        supplierId:
          item.seller_business_id ||
          item.supplierId ||
          o.seller_business_id ||
          '',
        supplierName:
          item.seller_business_name ||
          item.supplierName ||
          o.seller_business_name ||
          'Supplier',
        quantity: qty,
        unit: item.unit_code || item.unit || 'MT',
        pricePerUnit: resolvedUnitPrice,
        subtotal: lineSubtotal > 0 ? lineSubtotal : resolvedUnitPrice * qty,
      };
    });

    const consignments: SupplierConsignment[] = rawConsignments.map(
      (c: any) => {
        const cItems =
          Array.isArray(c.items) && c.items.length > 0
            ? c.items.map((item: any, index: number) => {
                const qty = parseFloat(String(item.quantity || '1')) || 1;
                const unitPriceMinor =
                  item.unit_price_minor ?? item.unitPriceMinor;
                const unitPriceFromMinor =
                  unitPriceMinor != null ? minorToRupees(unitPriceMinor) : 0;
                const rawUnitPrice = Number(
                  item.pricePerUnit || item.unitPrice || 0,
                );
                const unitPrice =
                  unitPriceFromMinor > 0 ? unitPriceFromMinor : rawUnitPrice;

                const lineTotalMinor =
                  item.line_total_minor ?? item.lineTotalMinor;
                const subFromMinor =
                  lineTotalMinor != null ? minorToRupees(lineTotalMinor) : 0;
                const rawSub = Number(item.subtotal || item.lineSubtotal || 0);
                const sub =
                  subFromMinor > 0
                    ? subFromMinor
                    : rawSub > 0
                      ? rawSub
                      : unitPrice * qty;

                return {
                  id: item.id || `item-${index}`,
                  listingId: item.lot_id || item.listingId,
                  packingProfiles: item.packing_profiles ?? [],
                  unitsPerPackSnapshot: item.units_per_pack_snapshot ?? null,
                  quantityText:
                    item.quantity == null ? undefined : String(item.quantity),
                  unitPriceMinor: storedMinor(
                    item.unit_price_minor ?? item.unitPriceMinor,
                  ),
                  lineTotalMinor: storedMinor(
                    item.line_total_minor ?? item.lineTotalMinor,
                  ),
                  productTitle:
                    item.title_snapshot ||
                    item.title ||
                    item.productTitle ||
                    'Commodity Lot',
                  supplierId: c.seller_business_id || item.seller_business_id,
                  supplierName:
                    c.seller_business_name ||
                    item.seller_business_name ||
                    'Supplier',
                  quantity: qty,
                  unit: item.unit_code || item.unit || 'MT',
                  pricePerUnit:
                    unitPrice > 0
                      ? unitPrice
                      : qty > 0
                        ? Math.round(sub / qty)
                        : 0,
                  subtotal: sub,
                };
              })
            : adaptedItems.filter(
                (i) =>
                  !c.seller_business_id ||
                  i.supplierId === c.seller_business_id,
              );

        const itemsSum = cItems.reduce(
          (acc: number, it: any) => acc + (it.subtotal || 0),
          0,
        );
        const goodsSub =
          (c.goods_subtotal_minor != null
            ? minorToRupees(c.goods_subtotal_minor)
            : 0) || itemsSum;
        const freightView =
          financialScope === 'BUYER_ORDER' &&
          String(c.status).toUpperCase() === 'CANCELLED'
            ? { state: 'NOT_REQUIRED' as const, amountMinor: null }
            : normalizeFreightView(c.freightView, financialScope);
        const freight =
          freightView.state === 'ACCEPTED'
            ? minorToRupees(freightView.amountMinor)
            : null;
        const rawJourney: any[] = Array.isArray(o.journey) ? o.journey : [];
        const links = rawJourney.filter(
          (j: any) =>
            j.consignmentId === c.id &&
            (j.orderId == null || j.orderId === o.id),
        );
        const dispatches = [
          ...new Map(
            links
              .filter((link: any) => link.sellerDispatch)
              .map((link: any) => [
                link.sellerDispatch.id ?? JSON.stringify(link.sellerDispatch),
                link.sellerDispatch,
              ]),
          ).values(),
        ];
        const jLink = {
          sellerDispatch: dispatches.length === 1 ? dispatches[0] : undefined,
        };

        const cDispatch =
          c.seller_dispatch ||
          c.sellerDispatch ||
          jLink?.sellerDispatch ||
          ((rawDispatch?.consignment_id || rawDispatch?.consignmentId) === c.id
            ? rawDispatch
            : undefined);

        const isDispatched = Boolean(cDispatch);
        const isCargoReady = Boolean(
          c.is_cargo_ready ??
          c.isCargoReady ??
          String(c.status || '').toLowerCase() === 'ready',
        );
        const tripResolution = projectedConsignmentTrip(
          o.id,
          c.id,
          c.status,
          rawJourney,
          Boolean(cDispatch),
        );
        const currentTrip =
          tripResolution.state === 'RESOLVED'
            ? links.find((link: any) => link.trip?.id === tripResolution.tripId)
                ?.trip
            : undefined;
        const tripStatus = (currentTrip?.status || '').toUpperCase();
        const assignment = assignmentView(
          tripResolution,
          links,
          currentTrip,
          c.status,
          Boolean(cDispatch),
        );
        const rawStatus = (c.status || '').toLowerCase();
        const consignmentStatus =
          // Cargo progresses independently while a pooled truck serves other buyers.
          (
            [
              'delivered',
              'cancelled',
              'delivery_pending_confirmation',
              'in_transit',
            ].includes(rawStatus)
              ? rawStatus
              : tripStatus === 'DELIVERY_PENDING_CONFIRMATION'
                ? 'delivery_pending_confirmation'
                : tripStatus === 'COMPLETED'
                  ? 'delivered'
                  : tripStatus === 'IN_TRANSIT' || rawStatus === 'in_transit'
                    ? 'in_transit'
                    : rawStatus === 'ready' || isCargoReady
                      ? 'ready'
                      : c.status || (isDispatched ? 'in_transit' : 'assigned')
          ).toLowerCase() as any;

        return {
          consignmentId: c.id,
          consignmentReference:
            typeof c.public_ref === 'string' ? c.public_ref : undefined,
          backendStatus:
            typeof c.status === 'string' ? c.status.toUpperCase() : undefined,
          cargoRequirements: {
            requiredBodyType: c.required_body_type ?? undefined,
            requiresRefrigeration:
              typeof c.requires_refrigeration === 'boolean'
                ? c.requires_refrigeration
                : undefined,
            isHazmat:
              typeof c.is_hazmat === 'boolean' ? c.is_hazmat : undefined,
            maxPackageLengthM:
              c.max_package_length_m == null
                ? undefined
                : Number(c.max_package_length_m),
          },
          version: c.version,
          packingVersion: c.packing_version ?? undefined,
          cargoMeasurementSource: c.cargo_measurement_source ?? undefined,
          estimatedDeliveryAt: c.estimated_delivery_at ?? undefined,
          tripId:
            tripResolution.state === 'RESOLVED'
              ? tripResolution.tripId
              : undefined,
          tripResolution,
          tripStatus: currentTrip?.status,
          supplierId: c.seller_business_id,
          supplierName: c.seller_business_name || 'Consignment Seller',
          originLocation:
            c.origin?.city || (typeof c.origin === 'string' ? c.origin : ''),
          destinationLocation:
            c.destination?.city ||
            (typeof c.destination === 'string' ? c.destination : '') ||
            o.destination?.city ||
            (typeof o.destination === 'string' ? o.destination : ''),
          items: cItems,
          goodsSubtotal: goodsSub,
          freightView,
          goodsSubtotalMinor: storedMinor(c.goods_subtotal_minor),
          allocatedFreightMinor:
            freightView.state === 'ACCEPTED' ? freightView.amountMinor : null,
          consignmentTotalMinor:
            financialScope === 'SELLER_GOODS' || freight !== null
              ? (storedMinor(c.total_minor) ?? null)
              : null,
          allocatedFreight: freight,
          consignmentTotal:
            financialScope === 'SELLER_GOODS'
              ? goodsSub
              : freight !== null && storedMinor(c.total_minor) !== undefined
                ? minorToRupees(c.total_minor)
                : null,
          status: consignmentStatus,
          deliveryCodeState:
            financialScope === 'BUYER_ORDER'
              ? normalizeDeliveryCodeState(c.delivery_code_state, c.id)
              : undefined,
          deliveryReceiptReady: c.delivery_receipt_ready === true,
          deliveryReceiptVerifiedAt: c.delivery_receipt_verified_at || null,
          isCargoReady,
          originDetails: c.origin,
          destinationDetails: c.destination,
          pickupContact: snapshotSchema.safeParse(c.origin).success
            ? snapshotSchema.parse(c.origin)
            : undefined,
          deliveryContact: snapshotSchema.safeParse(c.destination).success
            ? snapshotSchema.parse(c.destination)
            : undefined,
          assignedTruck:
            cDispatch?.vehicle_registration ||
            cDispatch?.vehicleRegistration ||
            assignment.assignment?.vehicle_registration ||
            undefined,
          assignedDriverName:
            cDispatch?.driver_name ||
            cDispatch?.driverName ||
            assignment.assignment?.driver_name ||
            undefined,
          assignedDriverPhone:
            cDispatch?.driver_phone_e164 ||
            cDispatch?.driverPhoneE164 ||
            undefined,
          assignmentView: assignment,
          sellerDispatch: cDispatch,
          targetPickupAt: c.target_pickup_at || c.targetPickupAt,
          scheduledDeliveryAt: c.scheduled_delivery_at || c.scheduledDeliveryAt,
          qrSvgUrl: `/api/v1/consignments/${c.id}/qr.svg`,
        };
      },
    );

    const totalItemsGoods = consignments.length
      ? consignments.reduce(
          (sum, consignment) => sum + consignment.goodsSubtotal,
          0,
        )
      : adaptedItems.reduce((sum, item) => sum + item.subtotal, 0);
    const goodsSubtotal =
      (o.goods_subtotal_minor != null
        ? minorToRupees(o.goods_subtotal_minor)
        : 0) || totalItemsGoods;
    const freightView = normalizeFreightView(o.freightView, financialScope);
    const freightTotal =
      freightView.state === 'ACCEPTED'
        ? minorToRupees(freightView.amountMinor)
        : null;
    const orderTotal =
      (o.total_minor != null ? minorToRupees(o.total_minor) : 0) ||
      goodsSubtotal + (freightTotal ?? 0);
    const orderDate = o.placed_at || o.created_at || '';

    const rawJourney: any[] = Array.isArray(o.journey) ? o.journey : [];
    const parsedSummary = paymentSummarySchema.safeParse(o.paymentSummary);
    const paymentSummary =
      financialScope === 'BUYER_ORDER' &&
      parsedSummary.success &&
      parsedSummary.data.totalMinor === storedMinor(o.total_minor)
        ? parsedSummary.data
        : null;
    const canSeePayments = financialScope === 'BUYER_ORDER';
    const rawPaymentRecords: any[] =
      canSeePayments && Array.isArray(o.paymentRecords) ? o.paymentRecords : [];
    const advancePaymentRecord = canSeePayments
      ? confirmedPayment(
          rawPaymentRecords.find(
            (record) =>
              record.purpose === 'ADVANCE' &&
              record.status === 'SUCCEEDED_DEMO',
          ) ??
            o.advancePaymentRecord ??
            o.advance_payment_record,
          o.id,
          'order_advance',
        )
      : undefined;
    const balancePaymentRecord = canSeePayments
      ? confirmedPayment(
          rawPaymentRecords.find(
            (record) =>
              record.purpose === 'BALANCE' &&
              record.status === 'SUCCEEDED_DEMO',
          ) ?? o.balancePaymentRecord,
          o.id,
          'order_balance',
        )
      : undefined;
    const paymentRecords = [advancePaymentRecord, balancePaymentRecord].filter(
      (record): record is OrderPaymentRecord => Boolean(record),
    );
    const balanceDue =
      paymentSummary?.state === 'AVAILABLE' &&
      paymentSummary.remainingMinor !== null
        ? minorToRupees(paymentSummary.remainingMinor)
        : null;
    const isPaid =
      Boolean(advancePaymentRecord) ||
      [
        'CONFIRMED',
        'ASSIGNED',
        'IN_TRANSIT',
        'READY_FOR_DISPATCH',
        'DELIVERY_PENDING_CONFIRMATION',
        'DELIVERED',
        'COMPLETED',
      ].includes(String(o.status || '').toUpperCase());

    return {
      orderId: o.id,
      goodsSubtotalMinor: storedMinor(o.goods_subtotal_minor),
      freightTotalMinor:
        freightView.state === 'ACCEPTED' ? freightView.amountMinor : null,
      chargesMinor: storedMinor(o.charges_minor),
      totalMinor: storedMinor(o.total_minor),
      advanceDueMinor: storedMinor(o.advance_due_minor),
      offerId: o.offer_id || o.offerId || undefined,
      offer_id: o.offer_id || o.offerId || undefined,
      orderReference: o.public_ref || `ORD-${o.id.slice(0, 8).toUpperCase()}`,
      buyerId: o.buyer_business_id,
      buyerBusinessName: o.buyer_business_name || 'Wholesale Buyer',
      aggregateGoodsAmount: goodsSubtotal,
      aggregateFreightAmount: freightTotal,
      freightView,
      landedTotalMinor:
        storedMinor(o.landedTotalMinor) !== undefined &&
        o.landedTotalMinor === storedMinor(o.total_minor)
          ? acceptedLandedTotal({
              goods: storedMinor(o.goods_subtotal_minor),
              charges: storedMinor(o.charges_minor),
              freight: freightView.amountMinor,
              total: o.landedTotalMinor,
              components: consignments
                .filter((c) => c.status !== 'cancelled')
                .map((c) => c.freightView!),
            })
          : null,
      additionalCharges: minorToRupees(o.charges_minor ?? 0),
      aggregateOrderTotal: orderTotal,
      financialScope,
      paymentSummary,
      advanceAmountRequired:
        paymentSummary?.advanceDueMinor != null
          ? minorToRupees(paymentSummary.advanceDueMinor)
          : null,
      remainingBalanceAmount: balanceDue,
      targetPickupAt: o.target_pickup_at || o.targetPickupAt,
      scheduledDeliveryAt: o.scheduled_delivery_at || o.scheduledDeliveryAt,
      status:
        ['COMPLETED', 'DELIVERED'].includes(
          String(o.status || '').toUpperCase(),
        ) ||
        (consignments.length > 0 &&
          consignments.every((c) => c.status === 'delivered'))
          ? 'delivered'
          : consignments.some(
                (c) => c.status === 'delivery_pending_confirmation',
              ) ||
              (o.status || '').toUpperCase() ===
                'DELIVERY_PENDING_CONFIRMATION' ||
              (!consignments.length &&
                rawJourney.some(
                  (j: any) =>
                    (j?.trip?.status || '').toUpperCase() ===
                    'DELIVERY_PENDING_CONFIRMATION',
                ))
            ? 'delivery_pending_confirmation'
            : !consignments.length &&
                rawJourney.some(
                  (j: any) =>
                    (j?.trip?.status || '').toUpperCase() === 'COMPLETED',
                )
              ? 'delivered'
              : rawDispatch &&
                  (o.status === 'placed' ||
                    o.status === 'confirmed' ||
                    o.status === 'assigned' ||
                    !o.status)
                ? 'in_transit'
                : isPaid && (o.status === 'placed' || o.status === 'PLACED')
                  ? 'confirmed'
                  : ((o.status || 'placed').toLowerCase() as any),
      sellerDispatch: rawDispatch,
      consignments,
      advancePaymentRecord,
      balancePaymentRecord,
      paymentRecords,
      journey: rawJourney,
      createdAt: orderDate,
      updatedAt: o.updated_at || orderDate,
      timeline: [
        {
          id: `tl-${o.id}`,
          timestamp: orderDate,
          title: 'Order Placed',
          description: `Order ${o.public_ref || o.id} registered on platform.`,
          status: (o.status || 'placed').toLowerCase() as any,
        },
        ...(rawDispatch
          ? [
              {
                id: `tl-disp-${o.id}`,
                timestamp: rawDispatch.dispatched_at || orderDate,
                title: 'Consignment Self-Dispatched',
                description: `Seller recorded self-dispatch with vehicle ${rawDispatch.vehicle_registration || rawDispatch.vehicleRegistration} and driver ${rawDispatch.driver_name || rawDispatch.driverName} (${rawDispatch.driver_phone_e164 || rawDispatch.driverPhoneE164}). This record does not provide live location.`,
                status: 'in_transit' as any,
              },
            ]
          : []),
      ],
    };
  },

  async getDeliveryHandoffCode(
    tripId: string,
    consignmentId?: string,
  ): Promise<{ code: string; expiresInSeconds: number; notice?: string }> {
    const url = consignmentId
      ? `/api/v1/trips/${tripId}/consignments/${consignmentId}/delivery-code`
      : `/api/v1/trips/${tripId}/delivery-code`;
    const res = await vtFetch<any>(url, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('del_code'),
      body: JSON.stringify({}),
    });
    return res.data;
  },

  async confirmConsignmentDelivery(
    tripId: string,
    consignmentId?: string,
    confirmationId?: string,
  ): Promise<any> {
    const url = consignmentId
      ? `/api/v1/trips/${tripId}/consignments/${consignmentId}/confirm-delivery`
      : `/api/v1/trips/${tripId}/confirm-delivery`;
    const res = await vtFetch<any>(url, {
      method: 'POST',
      idempotencyKey: generateIdempotencyKey('conf_del'),
      body: JSON.stringify({ confirmationId }),
    });
    return res.data;
  },

  async requestActionConfirmation(
    action: 'CONFIRM_DELIVERY' | 'ACCEPT_OFFER',
    resourceId: string,
  ): Promise<{
    confirmationId: string;
    expiresInSeconds: number;
    action: string;
    resourceId: string;
  }> {
    const res = await vtFetch<any>('/api/v1/action-confirmations', {
      method: 'POST',
      body: JSON.stringify({ action, resourceId }),
    });
    return res.data;
  },

  async verifyActionConfirmation(
    confirmationId: string,
    code: string,
  ): Promise<{ verified: boolean }> {
    const res = await vtFetch<any>(
      `/api/v1/action-confirmations/${encodeURIComponent(confirmationId)}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      },
    );
    return res.data;
  },
};
