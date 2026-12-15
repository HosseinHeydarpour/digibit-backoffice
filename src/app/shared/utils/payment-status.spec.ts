import type { PaymentStatus } from '@shared/models/payment.model';

import { isPaymentStatus, paymentStatusBadgeClass, paymentStatusLabel } from './payment-status';

describe('payment status helpers (BO-P02)', () => {
  it('labels every known wire value in Persian', () => {
    expect(paymentStatusLabel('Verified')).toBe('تاییدشده');
    expect(paymentStatusLabel('RefundPending')).toBe('در انتظار عودت');
  });

  it('falls back to a Persian unknown label and neutral badge for unexpected values', () => {
    expect(paymentStatusLabel('Unknown' as PaymentStatus)).toBe('نامشخص');
    expect(paymentStatusBadgeClass('Unknown' as PaymentStatus)).toContain('bg-gray-100');
  });

  it('recognises only known wire values', () => {
    expect(isPaymentStatus('Pending')).toBe(true);
    expect(isPaymentStatus('pending')).toBe(false);
    expect(isPaymentStatus(null)).toBe(false);
  });
});
