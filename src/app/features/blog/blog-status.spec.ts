import { blogStatusMeta, minutesUntil } from './blog-status';

describe('blog status (BO-L11)', () => {
  it('labels every status', () => {
    expect(blogStatusMeta('draft').label).toBe('پیش‌نویس');
    expect(blogStatusMeta('scheduled').label).toBe('زمان‌بندی‌شده');
    expect(blogStatusMeta('published').label).toBe('منتشرشده');
  });

  it('reports the remaining minutes and never a negative number', () => {
    expect(minutesUntil(null)).toBeNull();
    expect(minutesUntil(1_000_000, 0)).toBe(17);
    expect(minutesUntil(0, 10_000)).toBe(0);
  });
});
