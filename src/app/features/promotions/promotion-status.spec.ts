import {
  PROMOTION_STATUS_META,
  promotionStatus,
  promotionValueLabel,
  toDateInput,
  toEndOfDay,
  toStartOfDay,
} from './promotion-status';

const DAY = 86_400_000;

describe('promotion-status (BO-PR-03)', () => {
  const now = new Date(2026, 4, 15, 12).getTime();

  it('is inactive when the switch is off, whatever the dates say', () => {
    expect(promotionStatus({ isActive: false, startsAt: now - DAY, endsAt: now + DAY }, now)).toBe(
      'inactive',
    );
  });

  it('is upcoming before the start, active inside the window, expired after', () => {
    const window = { isActive: true, startsAt: now + DAY, endsAt: now + 2 * DAY };
    expect(promotionStatus(window, now)).toBe('upcoming');

    expect(promotionStatus({ ...window, startsAt: now - DAY }, now)).toBe('active');
    expect(promotionStatus({ ...window, startsAt: null, endsAt: now - 1 }, now)).toBe('expired');
  });

  it('treats an open-ended promotion as active', () => {
    expect(promotionStatus({ isActive: true, startsAt: null, endsAt: null }, now)).toBe('active');
  });

  it('has a label and a badge for every status', () => {
    for (const status of ['active', 'upcoming', 'expired', 'inactive'] as const) {
      expect(PROMOTION_STATUS_META[status].label.length).toBeGreaterThan(0);
      expect(PROMOTION_STATUS_META[status].badgeClass).toContain('bg-');
    }
  });

  it('formats a percentage and an amount with Persian digits', () => {
    expect(promotionValueLabel('percentage', 12)).toContain('٪');
    expect(promotionValueLabel('fixed', 500000)).toContain('تومان');
    expect(promotionValueLabel('fixed', 500000)).toContain('۵');
  });

  it('round-trips a local day through start and end of day', () => {
    const start = new Date(2026, 4, 1).getTime();

    expect(toDateInput(start)).toBe('2026-05-01');
    expect(toStartOfDay('2026-05-01')).toBe(start);
    expect(toEndOfDay('2026-05-01')).toBe(start + DAY - 1);
    expect(toStartOfDay(null)).toBeNull();
    expect(toEndOfDay('')).toBeNull();
    expect(toDateInput(null)).toBeNull();
  });
});
