import type { AnalyticsRange } from './models/analytics.model';

export const ANALYTICS_RANGE_LABELS: Readonly<Record<AnalyticsRange, string>> = {
  today: 'امروز',
  '7d': '۷ روز اخیر',
  '30d': '۳۰ روز اخیر',
};

const SOURCE_LABELS: Readonly<Record<string, string>> = {
  '(direct) / (none)': 'ورود مستقیم',
  '(direct) / direct': 'ورود مستقیم',
  'google / organic': 'گوگل (جستجوی ارگانیک)',
  'google / cpc': 'گوگل (تبلیغات)',
  'bing / organic': 'بینگ (جستجوی ارگانیک)',
};

const DEVICE_LABELS: Readonly<Record<string, string>> = {
  desktop: 'دسکتاپ',
  mobile: 'موبایل',
  tablet: 'تبلت',
  'smart tv': 'تلویزیون هوشمند',
  other: 'سایر',
};

/** Turns GA4's English source/medium values into Persian labels where known. */
export function sourceLabel(value: string): string {
  const normalized = value.trim();
  if (!normalized || normalized === '(not set)') {
    return 'نامشخص';
  }

  const known = SOURCE_LABELS[normalized.toLowerCase()];
  if (known) {
    return known;
  }

  const lower = normalized.toLowerCase();
  if (lower.startsWith('instagram')) {
    return 'اینستاگرام';
  }
  if (lower.startsWith('telegram') || lower.startsWith('t.me')) {
    return 'تلگرام';
  }
  if (lower.startsWith('torob')) {
    return 'ترب';
  }
  if (lower.startsWith('aparat')) {
    return 'آپارات';
  }
  if (lower.startsWith('whatsapp') || lower.startsWith('wa.me')) {
    return 'واتس‌اپ';
  }
  if (lower.startsWith('eitaa')) {
    return 'ایتا';
  }

  return normalized;
}

/** Translates GA4 device categories and keeps unknown values visible. */
export function deviceLabel(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized || normalized === '(not set)') {
    return 'نامشخص';
  }

  return DEVICE_LABELS[normalized] ?? value;
}

/** Localizes a two-letter country code from GA4 into Persian. */
export function countryLabel(value: string): string {
  const code = value.trim().toUpperCase();
  if (!code || code === '(NOT SET)') {
    return 'نامشخص';
  }
  if (code.length !== 2) {
    return value;
  }

  try {
    return new Intl.DisplayNames(['fa'], { type: 'region' }).of(code) ?? value;
  } catch {
    return value;
  }
}

/** Formats GA4's 0..1 engagement rate as a Persian percentage number. */
export function engagementPercent(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) {
    return 0;
  }

  return Math.min(100, Math.round(rate * 100));
}
