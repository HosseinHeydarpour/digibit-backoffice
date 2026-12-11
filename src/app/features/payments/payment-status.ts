// src/app/features/payments/payment-status.ts
//
// The labels/badge classes live in `@shared/utils/payment-status` because the
// order detail page reads them too. This file adds the payments-only filter
// options and re-exports the shared surface, so existing imports keep working.

import type { SelectOption } from '@shared/models';
import { PAYMENT_STATUSES, paymentStatusLabel } from '@shared/utils/payment-status';

import type { PaymentStatus } from './models/payment.model';

export {
  PAYMENT_STATUSES,
  isPaymentStatus,
  paymentStatusBadgeClass,
  paymentStatusLabel,
} from '@shared/utils/payment-status';

/** The filter select's options, with an explicit «همه» (`''`) row. */
export function paymentStatusOptions(): SelectOption<PaymentStatus | ''>[] {
  return [
    { label: 'همهٔ وضعیت‌ها', value: '' },
    ...PAYMENT_STATUSES.map((status) => ({ label: paymentStatusLabel(status), value: status })),
  ];
}
