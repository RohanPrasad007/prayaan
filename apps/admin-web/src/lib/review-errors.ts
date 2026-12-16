export type DocumentReviewErrorCode =
  | 'INVALID_REVIEW_RESPONSE'
  | 'INVALID_REVIEW_CHECKS'
  | 'INVALID_REVIEW_REASON'
  | 'INVALID_REVIEW_EXPIRY'
  | 'REVIEW_OUTLIVES_DOCUMENT'
  | 'RETRY_STORAGE_REQUIRED'
  | 'RETRY_RECORD_UNREADABLE'
  | 'EARLIER_DECISION_PENDING'
  | 'RETRY_KEY_UNAVAILABLE'
  | 'DOCUMENT_CHANGED'
  | 'REVIEW_REPLY_UNCONFIRMED';

// Additive classification: existing consumers retain the original Error message.
export class DocumentReviewError extends Error {
  constructor(
    public readonly code: DocumentReviewErrorCode,
    message: string,
  ) {
    super(message);
  }
}
