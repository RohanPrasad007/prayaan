export const vendorQueryKeys = {
  orderFreight: (userId: string, businessId: string, orderId: string) =>
    ['vendor', 'order-freight', userId, businessId, orderId] as const,
  profile: (userId: string, businessId: string) =>
    ['vendor', 'profile', userId, businessId] as const,
  catalogueProducts: ['vendor', 'catalogue', 'products'] as const,
  catalogueMetadata: ['vendor', 'catalogue', 'metadata'] as const,
  catalogueProduct: (userId: string, businessId: string, productId: string) =>
    ['vendor', 'catalogue', 'product', userId, businessId, productId] as const,
  listings: (userId: string, businessId: string) =>
    ['vendor', 'listings', userId, businessId] as const,
  priceEditAllowance: (userId: string, businessId: string) =>
    ['vendor', 'price-edit-allowance', userId, businessId] as const,
  orders: (userId: string, businessId: string) =>
    ['vendor', 'orders', userId, businessId] as const,
  order: (userId: string, businessId: string, orderId: string) =>
    ['vendor', 'order', userId, businessId, orderId] as const,
  disputes: (userId: string, businessId: string) =>
    ['vendor', 'disputes', userId, businessId] as const,
  dispute: (userId: string, businessId: string, disputeId: string) =>
    ['vendor', 'dispute', userId, businessId, disputeId] as const,
  rfqs: (userId: string, businessId: string) =>
    ['vendor', 'rfqs', userId, businessId] as const,
  rfq: (userId: string, businessId: string, rfqId: string) =>
    ['vendor', 'rfq', userId, businessId, rfqId] as const,
  tradeConversations: (userId: string, businessId: string) =>
    ['vendor', 'trade-conversations', userId, businessId] as const,
  tradeSummary: (userId: string, businessId: string) =>
    ['vendor', 'trade-conversations', userId, businessId, 'summary'] as const,
  cart: (userId: string, businessId: string) =>
    ['vendor', 'cart', userId, businessId] as const,
  cartValidation: (userId: string, businessId: string) =>
    ['vendor', 'cart-validation', userId, businessId] as const,
  freight: (
    userId: string,
    businessId: string,
    cartFingerprint: string,
    destination: string,
  ) =>
    [
      'vendor',
      'freight',
      userId,
      businessId,
      cartFingerprint,
      destination,
    ] as const,
  notifications: (userId: string, businessId: string) =>
    ['vendor', 'notifications', userId, businessId] as const,
  subscription: (userId: string, businessId: string) =>
    ['vendor', 'subscription', userId, businessId] as const,
  listingSubscription: (userId: string, businessId: string) =>
    ['vendor', 'listing-subscription', userId, businessId] as const,
  subscriptionPayments: (userId: string, businessId: string) =>
    ['vendor', 'subscription', userId, businessId, 'payments'] as const,
};
