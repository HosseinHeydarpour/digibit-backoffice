// src/app/features/payments/services/payments.service.ts
//
// The admin payments API (BO-102..BO-106). Every request goes through
// `ApiService`, which owns the base URL, the envelope unwrap and the error
// normalisation; this service owns the wire → model translation.
//
// Money: the API answers `amount` in Toman and `gatewayAmountRial` in Rial.
// The UI prints Toman only. Statuses are PascalCase and travel verbatim.
// Dates arrive as ISO strings and become UTC milliseconds here, so no page has
// to parse a date.

import { HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { map, type Observable } from 'rxjs';

import type {
  PaymentDetail,
  PaymentHealth,
  PaymentListItem,
  PaymentPage,
  PaymentQuery,
  PaymentStatus,
  ReconcileResult,
  RefundCompleteInput,
  RefundQueueItem,
  RefundResult,
} from '../models/payment.model';

const PAYMENTS_PATH = '/admin/payments';

/** The row shape the list endpoint actually answers. */
interface RawPaymentRow {
  readonly id: string;
  readonly orderId: string;
  readonly orderCode: string;
  readonly authority: string;
  readonly amount: number;
  readonly gatewayAmountRial: number;
  readonly status: string;
  readonly referenceId: string | null;
  readonly gatewayCode: number | null;
  readonly cardPan: string | null;
  readonly fee: number;
  readonly feeType: string | null;
  readonly attempts: number;
  readonly createdAt: string | number;
  readonly verifiedAt: string | number | null;
  readonly lastCheckedAt: string | number | null;
  readonly lastError: string | null;
}

interface RawPaymentPage {
  readonly items: readonly RawPaymentRow[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

interface RawPaymentDetail extends RawPaymentRow {
  readonly orderStatus: string;
  readonly orderTotal: number;
  readonly gatewayMessage: string | null;
  readonly cardHash: string | null;
  readonly refundReference: string | null;
  readonly refundedAt: string | number | null;
}

interface RawRefundRow {
  readonly id: string;
  readonly orderId: string;
  readonly orderCode: string;
  readonly amount: number;
  readonly authority: string;
  readonly referenceId: string | null;
  readonly gatewayCode: number | null;
  readonly lastError: string | null;
  readonly verifiedAt: string | number | null;
}

interface RawHealth {
  readonly pending2m: number;
  readonly pending30m: number;
  readonly refundPending: number;
  readonly mismatches: number;
  readonly lastPaymentAt: string | number | null;
  readonly workerEnabled: boolean;
  readonly simulatorEnabled: boolean;
  readonly sandbox: boolean;
  readonly configured: boolean;
}

/** ISO string or epoch ms → UTC millis; absent stays absent. */
function nullableMillis(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  return typeof value === 'number' ? value : Date.parse(value) || 0;
}

function millis(value: string | number): number {
  return nullableMillis(value) ?? 0;
}

/**
 * The list query, serialised once (BO-102 tc 9).
 *
 * `from`/`to` are UTC millis in the page state and ISO strings on the wire; the
 * backend's `DateTimeOffset` binder reads the ISO form. Empty text, a missing
 * code and non-positive paging are dropped, exactly like the other builders.
 */
export function buildPaymentQuery(query: PaymentQuery = {}): HttpParams {
  let params = new HttpParams();

  const setText = (key: string, value: string | null | undefined): void => {
    if (value === null || value === undefined) {
      return;
    }

    const text = value.trim();

    if (text !== '') {
      params = params.set(key, text);
    }
  };

  const setNumber = (key: string, value: number | undefined): void => {
    if (value === undefined || !Number.isFinite(value)) {
      return;
    }

    params = params.set(key, String(value));
  };

  const setDate = (key: string, value: number | undefined): void => {
    if (value === undefined || !Number.isFinite(value) || value < 0) {
      return;
    }

    params = params.set(key, new Date(value).toISOString());
  };

  setText('status', query.status);
  // `code` is an int and may be negative (-50 is the amount-mismatch code).
  setNumber('code', query.code);
  setDate('from', query.from);
  setDate('to', query.to);
  setText('query', query.query);

  if (query.page !== undefined && query.page > 0) {
    params = params.set('page', String(query.page));
  }

  if (query.pageSize !== undefined && query.pageSize > 0) {
    params = params.set('pageSize', String(query.pageSize));
  }

  return params;
}

/** One list row, normalised to the panel's model. Exported for the spec. */
export function mapPaymentListItem(raw: RawPaymentRow): PaymentListItem {
  return {
    id: raw.id,
    orderId: raw.orderId,
    orderCode: raw.orderCode,
    authority: raw.authority,
    amount: raw.amount,
    gatewayAmountRial: raw.gatewayAmountRial,
    status: raw.status as PaymentStatus,
    referenceId: raw.referenceId,
    gatewayCode: raw.gatewayCode,
    cardPan: raw.cardPan,
    fee: raw.fee,
    feeType: raw.feeType,
    attempts: raw.attempts,
    createdAt: millis(raw.createdAt),
    verifiedAt: nullableMillis(raw.verifiedAt),
    lastCheckedAt: nullableMillis(raw.lastCheckedAt),
    lastError: raw.lastError,
  };
}

/** The detail row: the list row plus the order/gateway context (BO-103). */
export function mapPaymentDetail(raw: RawPaymentDetail): PaymentDetail {
  return {
    ...mapPaymentListItem(raw),
    orderStatus: raw.orderStatus,
    orderTotal: raw.orderTotal,
    gatewayMessage: raw.gatewayMessage,
    cardHash: raw.cardHash,
    refundReference: raw.refundReference,
    refundedAt: nullableMillis(raw.refundedAt),
  };
}

/** `GET /admin/payments/refunds` — only the RefundPending rows (BO-105). */
export function mapRefundQueueItem(raw: RawRefundRow): RefundQueueItem {
  return {
    id: raw.id,
    orderId: raw.orderId,
    orderCode: raw.orderCode,
    amount: raw.amount,
    authority: raw.authority,
    referenceId: raw.referenceId,
    gatewayCode: raw.gatewayCode,
    lastError: raw.lastError,
    verifiedAt: nullableMillis(raw.verifiedAt),
  };
}

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  private readonly api = inject(ApiService);

  /**
   * `GET /admin/payments` with the URL's filters. The backend answers its own
   * `{ items, total, page, pageSize }` object (not the shared `Page` meta
   * envelope), so the shape is mapped here rather than through `getPage`.
   */
  list(query: PaymentQuery = {}): Observable<PaymentPage> {
    return this.api.get<RawPaymentPage>(PAYMENTS_PATH, buildPaymentQuery(query)).pipe(
      map((page) => ({
        items: page.items.map(mapPaymentListItem),
        total: page.total,
        page: page.page,
        pageSize: page.pageSize,
      })),
    );
  }

  /** `GET /admin/payments/{id}` — the full operational record. */
  get(id: string): Observable<PaymentDetail> {
    return this.api
      .get<RawPaymentDetail>(`${PAYMENTS_PATH}/${encodeURIComponent(id)}`)
      .pipe(map(mapPaymentDetail));
  }

  /** `GET /admin/payments/refunds` — the manual settlement queue. */
  refunds(): Observable<readonly RefundQueueItem[]> {
    return this.api
      .get<{ items: readonly RawRefundRow[]; total: number }>(`${PAYMENTS_PATH}/refunds`)
      .pipe(map((answer) => answer.items.map(mapRefundQueueItem)));
  }

  /**
   * `POST /payments/{id}/refund/complete` — finance confirms the bank transfer.
   * The reference is mandatory on both ends; a second confirmation answers 409.
   */
  completeRefund(id: string, input: RefundCompleteInput): Observable<RefundResult> {
    return this.api.post<RefundResult>(
      `/payments/${encodeURIComponent(id)}/refund/complete`,
      input,
    );
  }

  /** `GET /admin/payments/health` — counts + worker/config flags (BO-106). */
  health(): Observable<PaymentHealth> {
    return this.api.get<RawHealth>(`${PAYMENTS_PATH}/health`).pipe(
      map((health) => ({
        ...health,
        lastPaymentAt: nullableMillis(health.lastPaymentAt),
      })),
    );
  }

  /** `POST /admin/payments/reconcile` — the same run the worker performs. */
  reconcile(): Observable<ReconcileResult> {
    return this.api.post<ReconcileResult>(`${PAYMENTS_PATH}/reconcile`, {});
  }
}
