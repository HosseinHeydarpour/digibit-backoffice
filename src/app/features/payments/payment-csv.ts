import { formatPersianDate } from '@shared/pipes/persian-date.pipe';

import type { PaymentListItem, RefundQueueItem } from './models/payment.model';
import { paymentStatusLabel } from './payment-status';

/** Excel needs the BOM or Persian headers open as mojibake. */
const BOM = '\uFEFF';

/**
 * One CSV cell, safe against spreadsheet formula injection (SEC-43).
 *
 * A cell beginning with `= + - @`, a tab or a carriage return is prefixed with
 * an apostrophe and quoted, so Excel/Sheets treat it as text instead of
 * executing it. Numbers (including the negative gateway code) go through the
 * same rule on purpose: `-50` is a code, not a formula.
 */
function cell(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  const guarded = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;

  return /[",\n\r]/.test(guarded) ? `"${guarded.replaceAll('"', '""')}"` : guarded;
}

/**
 * Build the CSV for every filtered row (BO-102 tc 10). Pure and separate from
 * the download so the spec can assert the exact text: Persian headers, human
 * status labels, Persian dates, a BOM and formula-proof cells.
 */
export function buildPaymentsCsv(rows: readonly PaymentListItem[]): string {
  const header = [
    'کد سفارش',
    'مبلغ (تومان)',
    'وضعیت',
    'شمارهٔ ارجاع',
    'کد درگاه',
    'تلاش',
    'تاریخ ثبت',
  ];

  const lines = rows.map((row) =>
    [
      cell(row.orderCode),
      cell(row.amount),
      cell(paymentStatusLabel(row.status)),
      cell(row.referenceId),
      cell(row.gatewayCode),
      cell(row.attempts),
      cell(formatPersianDate(row.createdAt)),
    ].join(','),
  );

  return BOM + [header.join(','), ...lines].join('\r\n');
}

/** The refund queue's own export: same escaping, only the filtered rows (BO-105). */
export function buildRefundQueueCsv(rows: readonly RefundQueueItem[]): string {
  const header = [
    'کد سفارش',
    'مبلغ (تومان)',
    'شمارهٔ ارجاع',
    'Authority',
    'کد درگاه',
    'دلیل',
    'تاریخ تایید',
  ];

  const lines = rows.map((row) =>
    [
      cell(row.orderCode),
      cell(row.amount),
      cell(row.referenceId),
      cell(row.authority),
      cell(row.gatewayCode),
      cell(row.lastError),
      cell(row.verifiedAt === null ? '' : formatPersianDate(row.verifiedAt)),
    ].join(','),
  );

  return BOM + [header.join(','), ...lines].join('\r\n');
}

/** Trigger a client-side download; the DOM part is deliberately tiny. */
export function downloadCsv(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
