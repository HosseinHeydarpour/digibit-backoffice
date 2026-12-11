// src/app/features/payments/payment-paging.ts
//
// The payments list owns ONE URL state object: filters + page + size. That is
// deliberate — the backend takes `status/code/from/to/query/page/pageSize` in
// one request, so a change that reset the page in a second emission would fetch
// twice (the same rule `order-list` follows).
//
// `from`/`to` stay Gregorian `YYYY-MM-DD` strings because that is what the
// Jalali datepicker stores; `stateToQuery` converts them to inclusive UTC
// milliseconds for the wire.

import type { ParamMap } from '@angular/router';

import type { PaymentQuery, PaymentStatus } from './models/payment.model';
import { isPaymentStatus } from './payment-status';

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

export const DEFAULT_PAGE_SIZE: PageSize = 20;

export interface PaymentListState {
  readonly status: PaymentStatus | '';
  /** Gateway code as typed; may be negative (`-50`). `''` means no filter. */
  readonly code: string;
  /** Gregorian `YYYY-MM-DD`, as the Jalali control stores it. */
  readonly from: string | null;
  readonly to: string | null;
  readonly query: string;
  readonly page: number;
  readonly size: PageSize;
}

export const EMPTY_STATE: PaymentListState = {
  status: '',
  code: '',
  from: null,
  to: null,
  query: '',
  page: 1,
  size: DEFAULT_PAGE_SIZE,
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CODE_PATTERN = /^-?\d+$/;

export function isPageSize(value: number | null | undefined): value is PageSize {
  return (
    value !== null &&
    value !== undefined &&
    (PAGE_SIZE_OPTIONS as readonly number[]).includes(value)
  );
}

function readDate(value: string | null): string | null {
  if (value === null || !DATE_PATTERN.test(value)) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? value
    : null;
}

function readCode(value: string | null): string {
  const text = (value ?? '').trim();

  return CODE_PATTERN.test(text) ? text : '';
}

/** Read the whole list state from the URL; every key is validated. */
export function stateFromParams(params: ParamMap): PaymentListState {
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));

  return {
    status: isPaymentStatus(params.get('status')) ? (params.get('status') as PaymentStatus) : '',
    code: readCode(params.get('code')),
    from: readDate(params.get('from')),
    to: readDate(params.get('to')),
    query: (params.get('query') ?? '').trim(),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: isPageSize(size) ? size : DEFAULT_PAGE_SIZE,
  };
}

/** Start of the chosen local day — the range includes the day the user picked. */
function startOfDay(date: string): number {
  return new Date(`${date}T00:00:00`).getTime();
}

/** End of the chosen local day, so «تا امروز» includes today. */
function endOfDay(date: string): number {
  return new Date(`${date}T23:59:59.999`).getTime();
}

/** A range whose end precedes its start: the UI blocks the request, not the API. */
export function dateRangeInvalid(state: PaymentListState): boolean {
  return state.from !== null && state.to !== null && state.to < state.from;
}

/**
 * State → wire query. An inverted range sends NEITHER bound and the page shows
 * a message instead of asking the server an impossible question.
 */
export function stateToQuery(state: PaymentListState): PaymentQuery {
  const invalid = dateRangeInvalid(state);
  const code = Number(state.code);

  return {
    status: state.status === '' ? undefined : state.status,
    code: state.code === '' || !Number.isFinite(code) ? undefined : code,
    from: invalid || state.from === null ? undefined : startOfDay(state.from),
    to: invalid || state.to === null ? undefined : endOfDay(state.to),
    query: state.query.trim() === '' ? undefined : state.query.trim(),
    page: state.page,
    pageSize: state.size,
  };
}

/** Non-default state as URL keys; defaults are omitted so `/payments` stays clean. */
export function stateToQueryParams(state: PaymentListState): Record<string, string> {
  const params: Record<string, string> = {};

  if (state.status !== '') params['status'] = state.status;
  if (state.code !== '') params['code'] = state.code;
  if (state.from !== null) params['from'] = state.from;
  if (state.to !== null) params['to'] = state.to;
  if (state.query.trim() !== '') params['query'] = state.query.trim();
  if (state.page !== 1) params['page'] = String(state.page);
  if (state.size !== DEFAULT_PAGE_SIZE) params['size'] = String(state.size);

  return params;
}

export function stateEqual(a: PaymentListState, b: PaymentListState): boolean {
  return (
    a.status === b.status &&
    a.code === b.code &&
    a.from === b.from &&
    a.to === b.to &&
    a.query === b.query &&
    a.page === b.page &&
    a.size === b.size
  );
}

export function hasActiveFilters(state: PaymentListState): boolean {
  return (
    state.status !== '' ||
    state.code !== '' ||
    state.from !== null ||
    state.to !== null ||
    state.query.trim() !== ''
  );
}

export function totalPages(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}

/** Zero-based index of the first row on the current page (for a range label). */
export function firstRow(page: number, size: number): number {
  return (Math.max(1, page) - 1) * Math.max(1, size);
}

/**
 * The compact page list: up to seven pages all, above that first, last and the
 * active page ±1 with `null` for an ellipsis (the numbered paginator hides on a
 * phone and prints «صفحه ۲ از ۷» instead).
 */
export function pageWindow(page: number, pages: number): readonly (number | null)[] {
  if (pages <= 7) {
    return Array.from({ length: pages }, (_, index) => index + 1);
  }

  const first = 1;
  const last = pages;
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  const window: (number | null)[] = [first];

  if (start > 2) {
    window.push(null);
  }

  for (let value = start; value <= end; value += 1) {
    window.push(value);
  }

  if (end < pages - 1) {
    window.push(null);
  }

  window.push(last);

  return window;
}
