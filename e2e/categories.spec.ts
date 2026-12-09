import { expect, test } from '@playwright/test';

import { adminToken, createCategory } from './support/api';

/**
 * Three-level categories (BO-G01..G04): the tree reads the real tree endpoint,
 * so creating root → child → grandchild through the API and seeing all three
 * rows proves the contract and the renderer together.
 */
test('renders a three-level category tree', async ({ page, request }) => {
  const token = await adminToken(request);
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const rootName = `ریشه ${suffix}`;
  const childName = `فرزند ${suffix}`;
  const grandchildName = `نوه ${suffix}`;

  const root = await createCategory(request, token, rootName, `root-${suffix}`);
  const child = await createCategory(request, token, childName, `child-${suffix}`, root);
  await createCategory(request, token, grandchildName, `grand-${suffix}`, child);

  await page.goto('/categories');
  await expect(page.locator('[data-category-tree]')).toBeVisible();

  await expect(page.getByText(rootName).first()).toBeVisible();
  await expect(page.getByText(childName).first()).toBeVisible();
  await expect(page.getByText(grandchildName).first()).toBeVisible();
});
