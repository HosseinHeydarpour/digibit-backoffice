// src/app/features/payments/payment-error-copy.ts
//
// The implementation lives in `@shared/utils/payment-error-copy` because the
// order detail page shows the same gateway-code sentences. Re-exported here so
// the payments module keeps one import path.

export { feePayerLabel, paymentErrorCopy } from '@shared/utils/payment-error-copy';
export type { PaymentErrorCopy, PaymentErrorSeverity } from '@shared/utils/payment-error-copy';
