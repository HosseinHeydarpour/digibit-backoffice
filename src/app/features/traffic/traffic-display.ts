import { formatPersianDate } from '@shared/pipes/persian-date.pipe';
import { formatDigits } from '@shared/pipes/persian-digits.pipe';

import type { TrafficRange } from './models/traffic.model';

/**
 * One vocabulary for the visitors feature: report ranges, entry sources, device
 * categories and page types. Templates and specs read from here so a Persian
 * label never lives in a component or in two places at once.
 */
export const TRAFFIC_LABELS = {
  range: {
    today: 'امروز',
    '7d': '۷ روز اخیر',
    '30d': '۳۰ روز اخیر',
  } as Readonly<Record<TrafficRange, string>>,
  source: {
    torob: 'ترب',
    google_organic: 'جستجوی گوگل',
    google_ads: 'تبلیغات گوگل',
    direct: 'مستقیم',
    referral: 'سایر سایت‌ها',
  } as Readonly<Record<string, string>>,
  device: {
    mobile: 'موبایل',
    tablet: 'تبلت',
    desktop: 'رایانه',
    unknown: 'نامشخص',
  } as Readonly<Record<string, string>>,
  pageType: {
    home: 'صفحه اصلی',
    product: 'محصول',
    category: 'دسته‌بندی',
    product_list: 'فهرست محصولات',
    search: 'جستجو',
    blog: 'وبلاگ',
    blog_post: 'نوشتهٔ وبلاگ',
    blog_category: 'دستهٔ وبلاگ',
    content: 'صفحهٔ محتوا',
    cart: 'سبد خرید',
    checkout: 'تسویه‌حساب',
    payment: 'پرداخت',
    account: 'حساب کاربری',
    order_track: 'پیگیری سفارش',
    auth: 'ورود و ثبت‌نام',
    other: 'سایر',
  } as Readonly<Record<string, string>>,
} as const;

/** Persian label of a report range. */
export function trafficRangeLabel(range: TrafficRange): string {
  return TRAFFIC_LABELS.range[range] ?? range;
}

/**
 * Persian label of an entry source. For `referral` the external host is shown
 * in parentheses when known; any source outside the fixed list passes through
 * unchanged instead of being replaced by a generic word.
 */
export function trafficSourceLabel(source: string, referrerHost?: string | null): string {
  const normalized = source.trim().toLowerCase();
  const base = TRAFFIC_LABELS.source[normalized] ?? (source.trim() || 'نامشخص');

  if (normalized === 'referral' && referrerHost?.trim()) {
    return `${base} (${referrerHost.trim()})`;
  }

  return base;
}

/** Persian label of a device category. */
export function trafficDeviceLabel(deviceType: string): string {
  const normalized = deviceType.trim().toLowerCase();
  return TRAFFIC_LABELS.device[normalized] ?? (deviceType.trim() || 'نامشخص');
}

/** Persian label of a classified page type. */
export function trafficPageTypeLabel(pageType: string): string {
  const normalized = pageType.trim().toLowerCase();
  return TRAFFIC_LABELS.pageType[normalized] ?? (pageType.trim() || 'نامشخص');
}

const TEHRAN_TIME_ZONE = 'Asia/Tehran';

const TEHRAN_DATE_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: TEHRAN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const TEHRAN_TIME = new Intl.DateTimeFormat('fa-IR', {
  timeZone: TEHRAN_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const AVERAGE_FORMAT = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

function validTimestamp(value: number | null | undefined): Date | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Formats a UTC millisecond timestamp as a Jalali date and Tehran wall-clock
 * time, e.g. `۱۴۰۵/۱۰/۰۷، ۱۳:۳۰`. Tehran is UTC+03:30 all year, so the calendar
 * date is read from the Tehran day rather than the viewer's local timezone.
 * Missing or invalid values render `—` instead of `Invalid Date`.
 */
export function formatTehranDateTime(value: number | null | undefined): string {
  const date = validTimestamp(value);
  if (!date) {
    return '—';
  }

  const parts = TEHRAN_DATE_PARTS.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  const jalali = formatPersianDate(`${year}-${month}-${day}`, 'short');
  const time = TEHRAN_TIME.format(date);

  return `${jalali}، ${time}`;
}

/**
 * Formats a page-view duration in Persian digits. Null (the last page of a
 * session), negative or non-finite values render `—`; under one second uses
 * milliseconds, otherwise seconds, minutes or hours as appropriate.
 */
export function formatTrafficDuration(durationMs: number | null | undefined): string {
  if (
    durationMs === null ||
    durationMs === undefined ||
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {
    return '—';
  }

  if (durationMs < 1000) {
    return `${formatDigits(Math.round(durationMs))} میلی‌ثانیه`;
  }

  const totalSeconds = Math.floor(durationMs / 1000);
  if (totalSeconds < 60) {
    return `${formatDigits(totalSeconds)} ثانیه`;
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) {
    const seconds = totalSeconds % 60;
    return seconds === 0
      ? `${formatDigits(totalMinutes)} دقیقه`
      : `${formatDigits(totalMinutes)} دقیقه و ${formatDigits(seconds)} ثانیه`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0
    ? `${formatDigits(hours)} ساعت`
    : `${formatDigits(hours)} ساعت و ${formatDigits(minutes)} دقیقه`;
}

/** Formats the average pages per session KPI; invalid values become `۰`. */
export function formatTrafficAverage(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) {
    return formatDigits(0);
  }

  return AVERAGE_FORMAT.format(value);
}
