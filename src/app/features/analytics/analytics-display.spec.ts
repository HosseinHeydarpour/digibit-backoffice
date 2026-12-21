import { countryLabel, deviceLabel, engagementPercent, sourceLabel } from './analytics-display';

describe('analytics display helpers', () => {
  it('labels common traffic sources in Persian and keeps unknown ones', () => {
    expect(sourceLabel('(direct) / (none)')).toBe('ورود مستقیم');
    expect(sourceLabel('google / organic')).toBe('گوگل (جستجوی ارگانیک)');
    expect(sourceLabel('instagram.com / referral')).toBe('اینستاگرام');
    expect(sourceLabel('telegram / referral')).toBe('تلگرام');
    expect(sourceLabel('torob.com / referral')).toBe('ترب');
    expect(sourceLabel('(not set)')).toBe('نامشخص');
    expect(sourceLabel('news.example / referral')).toBe('news.example / referral');
  });

  it('translates device categories and countries', () => {
    expect(deviceLabel('mobile')).toBe('موبایل');
    expect(deviceLabel('desktop')).toBe('دسکتاپ');
    expect(deviceLabel('smart tv')).toBe('تلویزیون هوشمند');
    expect(deviceLabel('wearable')).toBe('wearable');
    expect(countryLabel('IR')).toBe('ایران');
    expect(countryLabel('(not set)')).toBe('نامشخص');
    expect(countryLabel('unknown')).toBe('unknown');
  });

  it('turns the engagement rate into a percentage', () => {
    expect(engagementPercent(0.554)).toBe(55);
    expect(engagementPercent(1)).toBe(100);
    expect(engagementPercent(1.4)).toBe(100);
    expect(engagementPercent(Number.NaN)).toBe(0);
  });
});
