import {
  formatTehranDateTime,
  formatTrafficAverage,
  formatTrafficDuration,
  trafficDeviceLabel,
  trafficPageTypeLabel,
  trafficRangeLabel,
  trafficSourceLabel,
} from './traffic-display';

describe('traffic display helpers', () => {
  it('labels known sources in Persian, shows referral hosts and keeps unknown values', () => {
    expect(trafficSourceLabel('torob')).toBe('ترب');
    expect(trafficSourceLabel('google_organic')).toBe('جستجوی گوگل');
    expect(trafficSourceLabel('google_ads')).toBe('تبلیغات گوگل');
    expect(trafficSourceLabel('direct')).toBe('مستقیم');
    expect(trafficSourceLabel('referral')).toBe('سایر سایت‌ها');
    expect(trafficSourceLabel('referral', 'example.com')).toBe('سایر سایت‌ها (example.com)');
    expect(trafficSourceLabel('TOROB')).toBe('ترب');
    expect(trafficSourceLabel('instagram')).toBe('instagram');
    expect(trafficSourceLabel('')).toBe('نامشخص');
  });

  it('labels devices and page types and passes unknown values through', () => {
    expect(trafficDeviceLabel('mobile')).toBe('موبایل');
    expect(trafficDeviceLabel('tablet')).toBe('تبلت');
    expect(trafficDeviceLabel('desktop')).toBe('رایانه');
    expect(trafficDeviceLabel('unknown')).toBe('نامشخص');
    expect(trafficDeviceLabel('console')).toBe('console');
    expect(trafficRangeLabel('today')).toBe('امروز');
    expect(trafficRangeLabel('7d')).toBe('۷ روز اخیر');
    expect(trafficRangeLabel('30d')).toBe('۳۰ روز اخیر');
    expect(trafficPageTypeLabel('product')).toBe('محصول');
    expect(trafficPageTypeLabel('order_track')).toBe('پیگیری سفارش');
    expect(trafficPageTypeLabel('weird')).toBe('weird');
  });

  it('formats durations in Persian digits and renders a dash for null or invalid input', () => {
    expect(formatTrafficDuration(null)).toBe('—');
    expect(formatTrafficDuration(undefined)).toBe('—');
    expect(formatTrafficDuration(Number.NaN)).toBe('—');
    expect(formatTrafficDuration(-100)).toBe('—');
    expect(formatTrafficDuration(500)).toBe('۵۰۰ میلی‌ثانیه');
    expect(formatTrafficDuration(1500)).toBe('۱ ثانیه');
    expect(formatTrafficDuration(60_000)).toBe('۱ دقیقه');
    expect(formatTrafficDuration(90_000)).toBe('۱ دقیقه و ۳۰ ثانیه');
    expect(formatTrafficDuration(3_600_000)).toBe('۱ ساعت');
    expect(formatTrafficDuration(3_660_000)).toBe('۱ ساعت و ۱ دقیقه');
  });

  it('formats UTC milliseconds as Jalali date and Tehran time', () => {
    expect(formatTehranDateTime(Date.UTC(2026, 11, 28, 10, 0))).toBe('۱۴۰۵/۱۰/۰۷، ۱۳:۳۰');
    expect(formatTehranDateTime(Date.UTC(2026, 11, 27, 20, 31))).toBe('۱۴۰۵/۱۰/۰۷، ۰۰:۰۱');
    expect(formatTehranDateTime(null)).toBe('—');
    expect(formatTehranDateTime(undefined)).toBe('—');
    expect(formatTehranDateTime(Number.NaN)).toBe('—');
  });

  it('formats the average pages per session and falls back to zero', () => {
    expect(formatTrafficAverage(1.666)).toBe('۱٫۶۷');
    expect(formatTrafficAverage(2)).toBe('۲');
    expect(formatTrafficAverage(0)).toBe('۰');
    expect(formatTrafficAverage(Number.NaN)).toBe('۰');
    expect(formatTrafficAverage(-1)).toBe('۰');
  });
});
