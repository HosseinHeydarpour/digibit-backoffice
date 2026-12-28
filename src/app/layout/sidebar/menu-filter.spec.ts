import { MENU, MENU_PERMISSIONS } from './menu';
import { filterMenu } from './menu-filter';
import type { MenuGroup } from './menu.model';

/** Flatten to `[groupLabel, itemLabel]` pairs so assertions read clearly. */
const flatten = (groups: readonly MenuGroup[]): string[][] =>
  groups.map((g) => [g.label, ...g.items.map((i) => i.label)]);

const labels = (groups: readonly MenuGroup[]): string[] =>
  groups.flatMap((g) => g.items.map((i) => i.label));

const groupLabels = (groups: readonly MenuGroup[]): string[] => groups.map((g) => g.label);

describe('filterMenu', () => {
  it('keeps only items the user has permission for (tc 1)', () => {
    const result = filterMenu(MENU, ['products.view']);

    expect(labels(result)).toEqual(['پیشخوان', 'محصولات', 'دسته‌بندی‌ها', 'برندها']);
    // The thing being tested is absence, not presence.
    expect(labels(result)).not.toContain('سفارش‌ها');
    expect(labels(result)).not.toContain('تنظیمات');
  });

  it('shows every item when all permissions and features are granted (tc 2)', () => {
    const result = filterMenu(MENU, MENU_PERMISSIONS, ['analytics']);

    expect(result).toHaveLength(MENU.length);
    expect(labels(result)).toHaveLength(28);
  });

  it('shows بازدیدکنندگان with reports.view without needing the analytics feature', () => {
    expect(labels(filterMenu(MENU, ['reports.view']))).toContain('بازدیدکنندگان');
    expect(labels(filterMenu(MENU, ['reports.view'], ['analytics']))).toContain('بازدیدکنندگان');
    expect(labels(filterMenu(MENU, MENU_PERMISSIONS, []))).toContain('بازدیدکنندگان');
    expect(labels(filterMenu(MENU, ['products.view']))).not.toContain('بازدیدکنندگان');
    expect(labels(filterMenu(MENU, []))).not.toContain('بازدیدکنندگان');
  });

  it('hides feature items until the server enables them', () => {
    const withoutFeature = filterMenu(MENU, MENU_PERMISSIONS);

    expect(labels(withoutFeature)).not.toContain('آمار بازدید');
    expect(labels(filterMenu(MENU, ['reports.view']))).not.toContain('آمار بازدید');

    const withFeature = filterMenu(MENU, ['reports.view'], ['analytics']);

    expect(labels(withFeature)).toContain('آمار بازدید');
  });

  it('shows only the permitted parts for a Support role (tc 3)', () => {
    // Support = tickets/comments/customers, per ARCHITECTURE.md §6.
    const result = filterMenu(MENU, ['tickets.view', 'comments.view', 'customers.view']);

    expect(labels(result)).toEqual(['پیشخوان', 'مشتریان', 'نظرات', 'پشتیبانی']);
    // A module Support cannot reach must be gone entirely.
    expect(labels(result)).not.toContain('محصولات');
    expect(labels(result)).not.toContain('تنظیمات');
  });

  it('drops a group whose items all disappear', () => {
    // No orders permission, so the whole «سفارش‌ها» group should vanish rather
    // than render a heading above an empty list.
    const result = filterMenu(MENU, ['products.view']);

    expect(groupLabels(result)).not.toContain('سفارش‌ها');
    expect(groupLabels(result)).toContain('فروشگاه');
  });

  it('keeps the dashboard for a user with no permissions at all', () => {
    // The dashboard carries no permission on purpose. A naive
    // `item.permission && !has(...)` filter would drop it and leave a blank
    // sidebar for every zero-grant user.
    const result = filterMenu(MENU, []);

    expect(labels(result)).toEqual(['پیشخوان']);
    expect(groupLabels(result)).toEqual(['فروشگاه']);
  });

  it('never mutates the input menu (tc 5)', () => {
    // MENU is module-level and shared. An in-place filter would leak one
    // user's access into the next render.
    const before = JSON.stringify(MENU);

    filterMenu(MENU, []);
    filterMenu(MENU, MENU_PERMISSIONS);
    filterMenu(MENU, ['products.view']);

    expect(JSON.stringify(MENU)).toBe(before);
    expect(labels(MENU)).toHaveLength(28);
  });

  it('returns new objects rather than the input references', () => {
    const result = filterMenu(MENU, MENU_PERMISSIONS);

    expect(result).not.toBe(MENU);
    expect(result[0]).not.toBe(MENU[0]);
    expect(result[0].items).not.toBe(MENU[0].items);
  });

  it('is order-stable and does not resurrect items across calls (tc 9)', () => {
    // Simulates switching accounts: a narrow result must not widen the next
    // one, which is what a mutation bug looks like in practice.
    const first = filterMenu(MENU, []);
    const second = filterMenu(MENU, MENU_PERMISSIONS, ['analytics']);
    const third = filterMenu(MENU, []);

    expect(first).toEqual(third);
    expect(labels(second)).toHaveLength(28);
  });

  it('shows the financial group per item grant (UI-005)', () => {
    const withView = filterMenu(MENU, ['payments.view']);

    expect(labels(withView)).toEqual(['پیشخوان', 'پرداخت‌ها', 'سلامت درگاه']);
    expect(groupLabels(withView)).toContain('مالی');

    const withRefund = filterMenu(MENU, ['payments.refund']);

    expect(labels(withRefund)).toEqual(['پیشخوان', 'صف عودت']);

    const withoutPayments = filterMenu(MENU, ['orders.view']);

    expect(labels(withoutPayments)).not.toContain('پرداخت‌ها');
    expect(groupLabels(withoutPayments)).not.toContain('مالی');
  });

  it('ignores unknown permissions without throwing (tc 10)', () => {
    const result = filterMenu(MENU, ['nonexistent.permission', 'products.view']);

    expect(labels(result)).toEqual(['پیشخوان', 'محصولات', 'دسته‌بندی‌ها', 'برندها']);
  });

  it('tolerates an empty menu', () => {
    expect(filterMenu([], ['products.view'])).toEqual([]);
  });

  it('gives every financial item its own grant', () => {
    const financial = MENU.find((group) => group.label === 'مالی');

    expect(financial).toBeDefined();
    expect(financial!.items.map((item) => item.routerLink)).toEqual([
      '/payments',
      '/payments/refunds',
      '/payments/health',
    ]);
    expect(financial!.items.map((item) => [item.routerLink, item.permission])).toEqual([
      ['/payments', 'payments.view'],
      ['/payments/refunds', 'payments.refund'],
      ['/payments/health', 'payments.view'],
    ]);
  });

  it('every permission in MENU is a known permission', () => {
    // Guards against a typo silently becoming a public item.
    const declared = new Set<string>(MENU_PERMISSIONS);
    expect(declared.size).toBeGreaterThan(0);

    for (const group of MENU) {
      for (const item of group.items) {
        if (item.permission !== undefined) {
          expect(declared.has(item.permission), `${item.label} -> ${item.permission}`).toBe(true);
        }
      }
    }
  });

  it('documents which items are public', () => {
    // Pinning this makes an accidental permission removal a test failure.
    const publicItems = MENU.flatMap((g) => g.items)
      .filter((i) => i.permission === undefined)
      .map((i) => i.label);

    expect(publicItems).toEqual(['پیشخوان']);
  });

  it('flatten helper keeps group/item shape for readability', () => {
    expect(flatten(filterMenu(MENU, ['products.view']))[0][0]).toBe('فروشگاه');
  });
});
