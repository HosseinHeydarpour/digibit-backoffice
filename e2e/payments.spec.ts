import { expect, test } from '@playwright/test';
import type { Route } from '@playwright/test';

import {
  adminToken,
  createAdminUser,
  findPaidOrder,
  orderCode,
  seedProcessingOrder,
} from './support/api';

/**
 * Payments module against the real API (BO-102..BO-108).
 *
 * A paid order is seeded once: the manual payment endpoint creates a real
 * Verified payment, so the list/detail/health pages have data even in a fresh
 * database. The refund confirmation is exercised by unit tests because making a
 * RefundPending row deterministic needs a gateway reverse or a database seed;
 * the order page's own dialog is checked here without sending the request.
 */
test.describe.configure({ mode: 'serial' });

let orderId = '';
let code = '';
let token = '';

test.beforeAll(async ({ request }) => {
  token = await adminToken(request);
  const existing = await findPaidOrder(request, token);

  if (existing) {
    orderId = existing.id;
    code = existing.code;
    return;
  }

  orderId = await seedProcessingOrder(request, token);
  code = await orderCode(request, token, orderId);
});

test('lists the real payment and opens its detail', async ({ page }) => {
  await page.goto(`/payments?query=${encodeURIComponent(code)}`);

  const row = page.locator('tbody tr').first();
  await expect(row).toContainText(code);
  await row.click();

  await expect(page).toHaveURL(/\/payments\/[0-9a-f-]{36}/);
  await expect(page.getByText('تاییدشده').first()).toBeVisible();
  await expect(page.getByText(code).first()).toBeVisible();
});

test('shows the real payment card on the order and opens the refund dialog', async ({ page }) => {
  await page.goto(`/orders/${orderId}`);

  await expect(page.locator('[data-payment-status]')).toContainText('تاییدشده');

  await page.locator('[data-refund]').click();
  await expect(page.getByRole('dialog').last()).toContainText('درخواست عودت وجه');
  await expect(page.locator('[data-refund-path]')).toContainText('reverse');
  await page.getByRole('dialog').last().getByRole('button', { name: 'انصراف' }).click();
});

test('renders health counters and runs a manual reconcile after confirmation', async ({ page }) => {
  await page.goto('/payments/health');

  await expect(page.locator('[data-pending-2m]')).toBeVisible();
  await expect(page.locator('[data-refund-pending]')).toBeVisible();

  await page.locator('[data-reconcile]').click();
  await page.getByRole('button', { name: 'اجرا کن' }).click();

  await expect(page.getByText(/تطبیق انجام شد/)).toBeVisible({ timeout: 20_000 });
});

test('loads the refund queue without breaking on an empty or populated set', async ({ page }) => {
  await page.goto('/payments/refunds');

  await expect(page.getByText('صف عودت').first()).toBeVisible();
  await expect(page.locator('app-refund-queue')).toBeVisible();
});

test('shows the error state and recovers on retry when the endpoint fails', async ({ page }) => {
  const match = (url: URL): boolean => url.pathname.endsWith('/api/v1/admin/payments');
  const handler = (route: Route): Promise<void> =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'boom' }),
    });

  await page.route(match, handler);
  await page.goto('/payments');

  await expect(page.getByText('دریافت تراکنش‌ها ناموفق بود')).toBeVisible();

  await page.unroute(match, handler);
  await page.getByRole('button', { name: 'تلاش دوباره' }).click();

  await expect(page.getByText('دریافت تراکنش‌ها ناموفق بود')).toBeHidden();
});

test('does not overflow the page at 320 and 375', async ({ page }) => {
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/payments');
    await page.waitForLoadState('networkidle');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );

    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
  }
});

test('opens payments from the sidebar', async ({ page }) => {
  await page.goto('/dashboard');

  await page.getByRole('link', { name: 'پرداخت‌ها' }).first().click();

  await expect(page).toHaveURL(/\/payments$/);
  await expect(page.locator('app-payment-list')).toBeVisible();
});

test('sends a direct URL without payments.view to /forbidden', async ({ browser, request }) => {
  const email = `payments-denied-${Date.now()}@digibit.local`;
  const password = 'Denied@123456';
  await createAdminUser(request, token, email, password, ['orders.view']);

  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();

  await page.goto('/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.click('button[type=submit]');
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  await page.goto('/payments');
  await expect(page).toHaveURL(/\/forbidden/);

  await context.close();
});
