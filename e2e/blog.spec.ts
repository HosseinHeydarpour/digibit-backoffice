import { expect, test } from '@playwright/test';

import { adminToken } from './support/api';
import { deleteBlogPost, ensureBlogCategory } from './support/blog-api';

/**
 * The backend checkout sits next to this repository locally, and inside it in
 * CI, so the fixture root comes from the environment with a local default.
 */
const BACKEND_ROOT = process.env['BACKEND_ROOT'] ?? '../backend';

/**
 * Blog backoffice (BO-L09..L13), against the real API.
 *
 * The article is a draft with a timestamped slug, so a rerun never collides and
 * the public site is not touched. The rich-text editor is driven through the
 * Quill contenteditable surface, which is the same path a human uses.
 */
test.beforeAll(async ({ request }) => {
  const token = await adminToken(request);
  await ensureBlogCategory(request, token);
});

test('creates a draft article and opens its edit page', async ({ page }) => {
  const title = `راهنمای تست ${Date.now()}`;

  await page.goto('/blog/new');
  await page.fill('#blog-title', title);

  await expect(page.locator('#blog-slug')).not.toHaveValue('');

  await page.locator('#blog-category').click();
  await page.getByRole('option').filter({ hasNotText: 'انتخاب دسته' }).first().click();

  const editor = page.locator('.ql-editor');
  await editor.click();
  await editor.fill('این یک متن آزمایشی برای مقالهٔ وبلاگ است که به‌اندازهٔ کافی طولانی است.');

  await page.getByRole('button', { name: 'ذخیره', exact: true }).click();

  await expect(page).toHaveURL(/\/blog\/.+\/edit/, { timeout: 15_000 });
  await expect(page.getByText('مقاله ذخیره شد.')).toBeVisible();
  await expect(page.locator('#blog-title')).toHaveValue(title);
});

test('publishes an article with a cover', async ({ page, request }) => {
  const title = `مقالهٔ منتشرشده ${Date.now()}`;
  const token = await adminToken(request);

  await page.goto('/blog/new');
  await page.fill('#blog-title', title);
  await page.locator('#blog-category').click();
  await page.getByRole('option').filter({ hasNotText: 'انتخاب دسته' }).first().click();

  const editor = page.locator('.ql-editor');
  await editor.click();
  await editor.fill('متن کامل این مقاله برای انتشار کافی است و بیش از بیست کاراکتر دارد.');

  await page
    .locator('input[type="file"]')
    .last()
    .setInputFiles(`${BACKEND_ROOT}/src/Digibit.Api/wwwroot/assets/images/blog/blog-1.jpg`);
  await expect(page.locator('img[alt="کاور مقاله"]')).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'انتشار همین حالا' }).click();

  await expect(page).toHaveURL(/\/blog\/.+\/edit/, { timeout: 15_000 });
  await expect(page.getByText('مقاله منتشر شد.')).toBeVisible();

  const id = page.url().match(/\/blog\/([^/]+)\/edit/)?.[1];

  if (id) {
    await deleteBlogPost(request, token, id);
  }
});

test('filters the article list by status from the URL', async ({ page }) => {
  await page.goto('/blog?status=draft');

  await expect(page).toHaveURL(/status=draft/);
  await expect(page.locator('app-page-header')).toContainText('وبلاگ');
  await expect(page.locator('table').first()).toBeVisible();
});

test('opens the categories page and creates a category in a dialog', async ({ page }) => {
  const name = `دستهٔ تست ${Date.now()}`;

  await page.goto('/blog/categories');
  await page.getByRole('button', { name: 'دستهٔ جدید' }).click();
  await page.fill('#category-name', name);
  await page.getByRole('button', { name: 'ساخت دسته' }).click();

  await expect(page.getByText('دسته ساخته شد.')).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();
});

test('opens the comment queue on the pending filter', async ({ page }) => {
  await page.goto('/blog/comments');

  await expect(page.locator('app-page-header')).toContainText('دیدگاه‌های وبلاگ');
  await expect(page.getByText(/صف تأیید دیدگاه‌ها/)).toBeVisible();
});
