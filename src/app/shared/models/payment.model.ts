/** Payment types shared by the payments module and the order detail page. */

/**
 * The payment state machine's closed set, exactly as the backend stores it.
 * PascalCase on purpose: the list filter compares this value to the stored one.
 */
export type PaymentStatus =
  'Pending' | 'Verified' | 'Failed' | 'Expired' | 'RefundPending' | 'Refunded';

/** `POST …/refund` answers this for both the reverse and the manual path. */
export interface RefundResult {
  readonly status: 'Refunded' | 'RefundPending';
  readonly orderStatus: string;
  readonly message: string;
}

/** `POST …/refund/complete` body (BO-105). */
export interface RefundCompleteInput {
  readonly reference: string;
  readonly note?: string;
}
