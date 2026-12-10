// src/app/features/promotions/promotion-status.ts
//
// The derived status and the date bridge. Nothing here is stored: a promotion's
// `isActive` is the admin's switch, while "upcoming" and "expired" are facts
// about the clock. One table feeds the list, the form and the docs.

import { formatDigits } from '@shared/pipes/persian-digits.pipe';
import { formatToman } from '@shared/pipes/toman.pipe';

import type { PromotionKind } from './models/promotion.model';

export type PromotionStatus = 'active' | 'upcoming' | 'expired' | 'inactive';

export interface PromotionStatusMeta {
  readonly label: string;
  readonly badgeClass: string;
}

export const PROMOTION_STATUS_META: Readonly<Record<PromotionStatus, PromotionStatusMeta>> = {
  active: {
    label: 'در حال اجرا',
    badgeClass: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  },
  upcoming: {
    label: 'آینده',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  },
  expired: {
    label: 'منقضی',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  },
  inactive: {
    label: 'غیرفعال',
    badgeClass: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  },
};

export interface PromotionWindow {
  readonly startsAt: number | null;
  readonly endsAt: number | null;
  readonly isActive: boolean;
}

/** Switch first, then the two dates; `now` is injectable for the specs. */
export function promotionStatus(promotion: PromotionWindow, now = Date.now()): PromotionStatus {
  if (!promotion.isActive) {
    return 'inactive';
  }

  if (promotion.startsAt !== null && promotion.startsAt > now) {
    return 'upcoming';
  }

  if (promotion.endsAt !== null && promotion.endsAt < now) {
    return 'expired';
  }

  return 'active';
}

/** «۱۲٪» or «۵۰۰٬۰۰۰ تومان» — the one formatter for the list and the form. */
export function promotionValueLabel(kind: PromotionKind, value: number): string {
  return kind === 'percentage' ? `${formatDigits(value)}٪` : formatToman(value);
}

const DAY = 86_400_000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Epoch ms → the datepicker's local `YYYY-MM-DD`, or `null`. */
export function toDateInput(millis: number | null | undefined): string | null {
  if (millis === null || millis === undefined) {
    return null;
  }

  const date = new Date(millis);

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local `YYYY-MM-DD` → the first millisecond of that day, or `null`. */
export function toStartOfDay(value: string | null): number | null {
  if (value === null || value === '') {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);

  return new Date(year, month - 1, day).getTime();
}

/** Local `YYYY-MM-DD` → the last millisecond of that day, or `null`. */
export function toEndOfDay(value: string | null): number | null {
  const start = toStartOfDay(value);

  return start === null ? null : start + DAY - 1;
}
