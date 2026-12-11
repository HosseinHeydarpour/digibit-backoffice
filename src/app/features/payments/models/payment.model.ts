// src/app/features/payments/models/payment.model.ts
//
// The payments module's schema (BO-102..BO-106). TYPES ONLY — labels, badge
// classes and page sizes live next to the code that reads them, because a
// runtime value reachable from both the eager spec bundle and the lazy
// `payments-routes` chunk can read back `undefined` in a field initialiser
// (the `TOMAN_UNIT` hazard in AGENTS.md).
//
// The wire statuses are PascalCase (`Pending`, `Verified`, …) exactly as the
// backend stores and filters them; the UI must not lowercase them on the way
// out or the `status=` filter silently matches nothing.

/** The payment state machine's closed set (`PaymentTransaction.Status`). */
export type PaymentStatus =
  'Pending' | 'Verified' | 'Failed' | 'Expired' | 'RefundPending' | 'Refunded';

/** `GET /admin/payments` one row. */
export interface PaymentListItem {
  readonly id: string;
  readonly orderId: string;
  readonly orderCode: string;
  readonly authority: string;
  /** Amount in Toman; `gatewayAmountRial` is the ×10 value sent to ZarinPal. */
  readonly amount: number;
  readonly gatewayAmountRial: number;
  readonly status: PaymentStatus;
  readonly referenceId: string | null;
  readonly gatewayCode: number | null;
  /** Already masked by the server (`502229******5995`); the full PAN never exists here. */
  readonly cardPan: string | null;
  readonly fee: number;
  readonly feeType: string | null;
  readonly attempts: number;
  /** UTC milliseconds. */
  readonly createdAt: number;
  readonly verifiedAt: number | null;
  readonly lastCheckedAt: number | null;
  readonly lastError: string | null;
}

/** `GET /admin/payments/{id}` — the list row plus the gateway/order context. */
export interface PaymentDetail extends PaymentListItem {
  readonly orderStatus: string;
  readonly orderTotal: number;
  readonly gatewayMessage: string | null;
  /**
   * SHA-256 of the card. Present in the response but deliberately NOT rendered:
   * it is a pseudonymous card identifier, not something support needs on screen.
   */
  readonly cardHash: string | null;
  readonly refundReference: string | null;
  readonly refundedAt: number | null;
}

/** `GET /admin/payments/refunds` one row (BO-105). */
export interface RefundQueueItem {
  readonly id: string;
  readonly orderId: string;
  readonly orderCode: string;
  readonly amount: number;
  readonly authority: string;
  readonly referenceId: string | null;
  readonly gatewayCode: number | null;
  readonly lastError: string | null;
  readonly verifiedAt: number | null;
}

/** `GET /admin/payments/health` (BO-106). */
export interface PaymentHealth {
  readonly pending2m: number;
  readonly pending30m: number;
  readonly refundPending: number;
  readonly mismatches: number;
  readonly lastPaymentAt: number | null;
  readonly workerEnabled: boolean;
  readonly simulatorEnabled: boolean;
  readonly sandbox: boolean;
  readonly configured: boolean;
}

/** `POST /admin/payments/reconcile`. */
export interface ReconcileResult {
  readonly reconciled: number;
  readonly unverified: number;
}

/** `POST /admin/orders/{id}/refund` / `POST /payments/{id}/refund`. */
export interface RefundResult {
  readonly status: 'Refunded' | 'RefundPending';
  readonly orderStatus: string;
  readonly message: string;
}

/** `POST …/refund/complete` body. */
export interface RefundCompleteInput {
  readonly reference: string;
  readonly note?: string;
}

/** One page of the list; mirrors the server's own envelope keys. */
export interface PaymentPage {
  readonly items: readonly PaymentListItem[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

/** The wire query the list page builds (`from`/`to` are UTC milliseconds). */
export interface PaymentQuery {
  readonly status?: PaymentStatus;
  readonly code?: number;
  readonly from?: number;
  readonly to?: number;
  readonly query?: string;
  readonly page?: number;
  readonly pageSize?: number;
}
