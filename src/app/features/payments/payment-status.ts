// src/app/features/payments/payment-status.ts
//
// The payments module's single status → label + badge mapping. Runtime values,
// so they live next to the code (never in `models/`). The wire values are
// PascalCase; labels are Persian and the badge always carries text, because a
// colour alone is invisible to a screen reader and a monochrome print.

import type { SelectOption } from '@shared/models';

import type { PaymentStatus } from './models/payment.model';

/** Every status the filter offers, in the state machine's display order. */
export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'Pending',
  'Verified',
  'Failed',
  'Expired',
  'RefundPending',
  'Refunded',
];

const LABELS: Readonly<Record<PaymentStatus, string>> = {
  Pending: 'در انتظار پرداخت',
  Verified: 'تاییدشده',
  Failed: 'ناموفق',
  Expired: 'منقضی',
  RefundPending: 'در انتظار عودت',
  Refunded: 'عودت‌شده',
};

/** Persian label; an unknown wire value reads «نامشخص», never raw English. */
export function paymentStatusLabel(status: PaymentStatus): string {
  return LABELS[status] ?? 'نامشخص';
}

/**
 * The pill classes, dark mode included. RefundPending is amber rather than the
 * Pending yellow so a payment waiting for finance is not read as one waiting
 * for the customer.
 */
export function paymentStatusBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case 'Verified':
      return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400';
    case 'Pending':
      return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400';
    case 'RefundPending':
      return 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400';
    case 'Refunded':
      return 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400';
    case 'Failed':
      return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400';
    default:
      return 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300';
  }
}

/** The filter select's options, with an explicit «همه» (`''`) row. */
export function paymentStatusOptions(): SelectOption<PaymentStatus | ''>[] {
  return [
    { label: 'همهٔ وضعیت‌ها', value: '' },
    ...PAYMENT_STATUSES.map((status) => ({ label: paymentStatusLabel(status), value: status })),
  ];
}

/** True for a wire value the UI knows; a malformed URL is not trusted. */
export function isPaymentStatus(value: string | null): value is PaymentStatus {
  return value !== null && (PAYMENT_STATUSES as readonly string[]).includes(value);
}
