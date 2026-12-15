import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * BO-P10: axe against the running app, not only Storybook.
 *
 * `axe-core` is already installed with the Storybook a11y addon, so this does
 * not add a dependency. Only serious/critical findings fail: the task is a
 * gate for real barriers, not a count of every advisory note.
 */
const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

const PAGES = [
  '/dashboard',
  '/products',
  '/products/new',
  '/categories',
  '/brands',
  '/orders',
  '/customers',
  '/coupons',
  '/shipping',
  '/payments',
  '/payments/refunds',
  '/payments/health',
  '/banners',
  '/collections',
  '/promotions',
  '/pages',
  '/faq',
  '/media',
  '/comments',
  '/blog',
  '/blog/new',
  '/tickets',
  '/contacts',
  '/system',
  '/access',
  '/settings',
  '/profile',
];

async function seriousViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ content: AXE });

  return page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run: (
            context: Document,
            options: { runOnly: string[] },
          ) => Promise<{
            violations: Array<{
              id: string;
              help: string;
              impact: string;
              nodes: Array<{ target: string[]; html: string }>;
            }>;
          }>;
        };
      }
    ).axe;

    const result = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    });

    return result.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => {
        const targets = violation.nodes.map((node) => node.target.join(' ')).join(' | ');
        return `${violation.id}: ${violation.help} (${violation.nodes.length}) [${targets}]`;
      });
  });
}

for (const path of PAGES) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    // The shell shows a translucent loading overlay while data loads; auditing
    // that frame reports contrast failures on a screen no user reads.
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });

    expect(await seriousViolations(page)).toEqual([]);
  });
}

test.describe('public login page', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('/login has no serious accessibility violations', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#login-email')).toBeVisible();

    expect(await seriousViolations(page)).toEqual([]);
  });
});
