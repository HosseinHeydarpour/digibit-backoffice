import { feePayerLabel, paymentErrorCopy } from './payment-error-copy';

describe('paymentErrorCopy (BO-103)', () => {
  it('returns null when the row has no gateway code', () => {
    expect(paymentErrorCopy(null)).toBeNull();
  });

  it('explains the amount mismatch -50 as a review, not a success', () => {
    const copy = paymentErrorCopy(-50);

    expect(copy?.severity).toBe('warning');
    expect(copy?.title).toContain('اختلاف مبلغ');
    expect(copy?.body).toContain('Paid');
  });

  it('explains -51 as an unfinished payment', () => {
    expect(paymentErrorCopy(-51)?.body).toContain('کامل نکرده');
  });

  it('explains -52 as temporary and asks for a spaced retry', () => {
    const copy = paymentErrorCopy(-52);

    expect(copy?.severity).toBe('warning');
    expect(copy?.body).toContain('دوباره');
  });

  it('explains -54 as an invalid authority', () => {
    expect(paymentErrorCopy(-54)?.title).toContain('Authority');
  });

  it('explains -63 as past the 30-minute reverse window', () => {
    const copy = paymentErrorCopy(-63);

    expect(copy?.severity).toBe('warning');
    expect(copy?.title).toContain('۳۰ دقیقه');
  });

  it('treats 100 and 101 as success', () => {
    expect(paymentErrorCopy(100)?.severity).toBe('success');
    expect(paymentErrorCopy(101)?.severity).toBe('success');
  });

  it('never guesses an unknown code', () => {
    const copy = paymentErrorCopy(-999);

    expect(copy?.title).toContain('خارج از جدول');
    expect(copy?.body).toContain('حدس');
  });

  it('labels the fee payer', () => {
    expect(feePayerLabel('Merchant')).toBe('فروشنده');
    expect(feePayerLabel('Payer')).toBe('پرداخت‌کننده');
    expect(feePayerLabel(null)).toBe('نامشخص');
  });
});
