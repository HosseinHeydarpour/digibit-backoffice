import { formatPersianDate } from '@shared/pipes/persian-date.pipe';
import { formatDigits } from '@shared/pipes/persian-digits.pipe';
import { formatToman } from '@shared/pipes/toman.pipe';

import type { OrderListItem } from './models/order.model';
import { orderStatusLabel } from './order-status';

/** Excel needs the BOM or Persian headers open as mojibake. */
const BOM = '\uFEFF';

function cell(value: string | number): string {
  const text = String(value);
  const guarded = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;

  return /[",\n\r]/.test(guarded) ? `"${guarded.replaceAll('"', '""')}"` : guarded;
}

/**
 * Build the CSV for the filtered rows (BO-H08).
 *
 * Pure and separate from the download so the spec can assert the exact text:
 * header row in Persian, human labels instead of status codes, a Persian date,
 * and a BOM so Excel opens the file correctly.
 */
export function buildOrdersCsv(rows: readonly OrderListItem[]): string {
  const header = ['کد سفارش', 'مشتری', 'تعداد اقلام', 'مبلغ کل (تومان)', 'وضعیت', 'تاریخ ثبت'];

  const lines = rows.map((row) =>
    [
      cell(row.code),
      cell(row.customerName),
      cell(formatDigits(row.itemCount)),
      cell(formatToman(row.total, { unit: false })),
      cell(orderStatusLabel(row.status)),
      cell(formatPersianDate(row.createdAt)),
    ].join(','),
  );

  return BOM + [header.join(','), ...lines].join('\r\n');
}

/** Trigger a client-side download; the DOM part is deliberately tiny. */
export function downloadCsv(content: string, filename: string): void {
  downloadBlob(new Blob([content], { type: 'text/csv;charset=utf-8' }), filename);
}

/** Save a server-generated file; the name is the only thing the client chooses. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
