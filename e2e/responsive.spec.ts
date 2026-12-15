import { expect, test } from '@playwright/test';

/**
 * BO-B17: responsive matrix across phone, tablet, laptop and wide desktop.
 *
 * Every key page must stay inside the viewport, the shell topbar must not
 * overflow, and the mobile-only affordances (drawer, dialog, table wrapper and
 * stat-card breakpoint) must work at 320–375px.
 */
const KEY_ROUTES = [
  '/dashboard',
  '/products',
  '/products/new',
  '/categories',
  '/brands',
  '/orders',
  '/payments',
  '/access',
  '/settings',
  '/banners',
];

for (const width of [320, 375, 768, 1280, 1920]) {
  test(`${width}px: key pages do not scroll sideways and the topbar fits`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });

    const failures: Array<{ path: string; pageOverflow: number; topbarOverflow: number }> = [];

    for (const path of KEY_ROUTES) {
      await page.goto(path);
      await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });

      const metrics = await page.evaluate(() => {
        const header = document.querySelector('header');
        return {
          pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
          topbarOverflow: header ? header.scrollWidth - header.clientWidth : 0,
        };
      });

      if (metrics.pageOverflow > 1 || metrics.topbarOverflow > 1) {
        failures.push({ path, ...metrics });
      }
    }

    expect(failures).toEqual([]);
  });
}

test.describe('mobile layout at 375px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the mobile hamburger opens the drawer', async ({ page }) => {
    await page.goto('/dashboard');

    await page.locator('header button').first().click();

    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('tables keep their horizontal scroll wrapper', async ({ page }) => {
    await page.goto('/access');
    await expect(page.locator('main h1').first()).toBeVisible();

    const wrapper = page
      .locator('main div.overflow-x-auto')
      .filter({ has: page.locator('table') })
      .first();
    await expect(wrapper.locator('table')).toBeVisible();
    expect(await wrapper.evaluate((element) => getComputedStyle(element).overflowX)).toBe('auto');
  });

  test('dialogs fit the viewport and close with Escape', async ({ page }) => {
    await page.goto('/access');
    await expect(page.locator('main h1').first()).toBeVisible();

    await page.getByRole('button', { name: 'ادمین جدید' }).click();
    const dialog = page.locator('.p-dialog:visible').first();
    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});

test('stat cards stack at 320px and share a row at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/dashboard');
  await expect(page.locator('main h1').first()).toBeVisible();

  const cards = page.locator('main app-stat-card');
  await expect(cards).toHaveCount(4, { timeout: 10_000 });
  const first = await cards.nth(0).boundingBox();
  const second = await cards.nth(1).boundingBox();
  expect(first && second).toBeTruthy();
  expect(second!.y).toBeGreaterThan(first!.y + 10);

  await page.setViewportSize({ width: 375, height: 900 });
  const firstWide = await cards.nth(0).boundingBox();
  const secondWide = await cards.nth(1).boundingBox();
  expect(Math.abs(secondWide!.y - firstWide!.y)).toBeLessThanOrEqual(2);
});
