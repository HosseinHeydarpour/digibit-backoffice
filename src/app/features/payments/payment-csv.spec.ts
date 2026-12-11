import type { PaymentListItem, RefundQueueItem } from './models/payment.model';
import { buildPaymentsCsv, buildRefundQueueCsv } from './payment-csv';

const ROW: PaymentListItem = {
  id: 'p-1',
  orderId: 'o-1',
  orderCode: 'DB-140512-0042',
  authority: 'A0000000000000000000000000000wwOGYpd',
  amount: 1_250_000,
  gatewayAmountRial: 12_500_000,
  status: 'Verified',
  referenceId: '201',
  gatewayCode: 100,
  cardPan: '502229******5995',
  fee: 1000,
  feeType: 'Merchant',
  attempts: 2,
  createdAt: 1_766_000_000_000,
  verifiedAt: 1_766_000_060_000,
  lastCheckedAt: null,
  lastError: null,
};

describe('buildPaymentsCsv (BO-102)', () => {
  it('starts with a BOM and prints Persian headers', () => {
    const csv = buildPaymentsCsv([ROW]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')[0]).toContain('کد سفارش');
    expect(csv.split('\r\n')[0]).toContain('مبلغ (تومان)');
    expect(csv.split('\r\n')[0]).toContain('وضعیت');
  });

  it('uses the human status label rather than the wire value', () => {
    const csv = buildPaymentsCsv([ROW]);

    expect(csv).toContain('تاییدشده');
    expect(csv).not.toContain('Verified');
  });

  it('neutralises formula cells from the left edge', () => {
    const csv = buildPaymentsCsv([
      {
        ...ROW,
        orderCode: '=HYPERLINK("http://evil")',
        referenceId: '+201',
      },
    ]);
    const line = csv.split('\r\n')[1];

    expect(line).toContain('"\'=HYPERLINK(""http://evil"")"');
    expect(line).toContain("'+201");
  });

  it('prefixes the negative gateway code so a spreadsheet cannot read it as a formula', () => {
    const csv = buildPaymentsCsv([{ ...ROW, gatewayCode: -50 }]);

    expect(csv.split('\r\n')[1]).toContain("'-50");
  });

  it('quotes a value containing a comma and escapes its quotes', () => {
    const csv = buildPaymentsCsv([{ ...ROW, orderCode: 'DB,42"X' }]);

    expect(csv).toContain('"DB,42""X"');
  });

  it('prints «ثبت نشده» for a missing reference is not its job — it prints an empty cell', () => {
    const csv = buildPaymentsCsv([{ ...ROW, referenceId: null }]);
    const cells = csv.split('\r\n')[1].split(',');

    expect(cells[3]).toBe('');
  });

  it('handles an empty list as header only', () => {
    const csv = buildPaymentsCsv([]);

    expect(csv.split('\r\n')).toHaveLength(1);
  });
});

describe('buildRefundQueueCsv (BO-105)', () => {
  const QUEUE_ROW: RefundQueueItem = {
    id: 'p-1',
    orderId: 'o-1',
    orderCode: 'DB-140512-0042',
    amount: 1_250_000,
    authority: 'A0000000000000000000000000000wwOGYpd',
    referenceId: '201',
    gatewayCode: -63,
    lastError: 'تسویهٔ دستی',
    verifiedAt: 1_766_000_060_000,
  };

  it('starts with a BOM and prints the queue headers', () => {
    const csv = buildRefundQueueCsv([QUEUE_ROW]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')[0]).toContain('کد سفارش');
    expect(csv.split('\r\n')[0]).toContain('شمارهٔ ارجاع');
    expect(csv.split('\r\n')[0]).toContain('تاریخ تایید');
  });

  it('neutralises a formula in the reason', () => {
    const csv = buildRefundQueueCsv([{ ...QUEUE_ROW, lastError: '=SUM(A1)' }]);

    expect(csv).toContain("'=SUM(A1)");
  });

  it('prints an empty date cell when verifiedAt is missing', () => {
    const csv = buildRefundQueueCsv([{ ...QUEUE_ROW, verifiedAt: null }]);
    const cells = csv.split('\r\n')[1].split(',');

    expect(cells.at(-1)).toBe('');
  });
});
