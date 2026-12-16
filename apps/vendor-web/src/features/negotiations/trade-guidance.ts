import type { CommercialOffer, NegotiationThread } from '@/types/negotiation';
/** Never infer whose turn it is from array ordering or a missing participant. */
export function currentProposer(thread: NegotiationThread): string | undefined {
  const current =
    Number.isInteger(thread.version) && thread.version! > 0
      ? thread.offers.find((offer) => offer.version === thread.version)
      : undefined;
  const candidate = thread.proposerBusinessId ?? current?.senderId;
  return candidate === thread.buyerId || candidate === thread.sellerId
    ? candidate
    : undefined;
}
export function tradeGuidance(
  thread: NegotiationThread,
  businessId: string,
  now = Date.now(),
) {
  const counterpart =
    businessId === thread.buyerId ? thread.sellerName : thread.buyerName;
  if (
    thread.status === 'converted_to_order' ||
    (thread.status === 'accepted' && thread.orderId)
  )
    return {
      title: 'Order created',
      detail:
        'Open the linked order for delivery, freight and payment progress.',
      needsResponse: false,
    };
  if (thread.status === 'accepted')
    return {
      title: 'Commercial terms accepted',
      detail:
        businessId === thread.buyerId
          ? 'Confirm your delivery gate to create the order.'
          : `Waiting for ${counterpart} to create the order.`,
      needsResponse: false,
    };
  if (thread.status === 'draft')
    return {
      title: 'Draft · not sent',
      detail:
        businessId === thread.sellerId
          ? 'Review your product terms, then publish this offer to the Buyer.'
          : 'The Seller has not published this offer yet.',
      needsResponse: false,
    };
  if (['open', 'countered'].includes(thread.status)) {
    const expiry = thread.validUntil
      ? Date.parse(thread.validUntil)
      : undefined;
    if (expiry !== undefined && !Number.isFinite(expiry))
      return {
        title: 'Offer validity unavailable',
        detail: 'Refresh to confirm the current offer before responding.',
        needsResponse: false,
      };
    if (expiry !== undefined && expiry <= now)
      return {
        title: 'Offer validity ended',
        detail: 'Refresh the conversation. These terms cannot be accepted now.',
        needsResponse: false,
      };
    const proposer = currentProposer(thread);
    if (!proposer)
      return {
        title: 'Response status unavailable',
        detail: 'Refresh to confirm who proposed the current terms.',
        needsResponse: false,
      };
    if (proposer === businessId)
      return {
        title: `Waiting for ${counterpart}`,
        detail:
          'Your latest commercial offer is awaiting their response. Chat can continue.',
        needsResponse: false,
      };
    return {
      title: 'Your response is needed',
      detail: 'Review the current offer, then accept it or send counter terms.',
      needsResponse: true,
    };
  }
  return {
    title:
      thread.status === 'expired'
        ? 'Offer expired'
        : thread.status === 'withdrawn'
          ? 'Offer withdrawn'
          : ['rejected', 'closed_rejected'].includes(thread.status)
            ? 'Offer rejected'
            : 'Offer status unavailable',
    detail:
      'History remains available. Start a new offer if you want to propose new terms.',
    needsResponse: false,
  };
}
export function revisionLabel(
  offer: CommercialOffer,
  thread: NegotiationThread,
) {
  if (
    offer.id === thread.acceptedVersionId ||
    offer.id === thread.acceptedTermsVersion?.versionId ||
    offer.status === 'accepted'
  )
    return 'Accepted terms';
  if (
    Number.isInteger(offer.version) &&
    Number.isInteger(thread.version) &&
    offer.version! < thread.version!
  )
    return 'Superseded · history only';
  if (
    Number.isInteger(thread.version) &&
    thread.version! > 0 &&
    offer.version === thread.version
  )
    return 'Current offer';
  return 'Historical proposal · version unconfirmed';
}
