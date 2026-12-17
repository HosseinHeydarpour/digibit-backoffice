import { expect, test } from '@playwright/test';

import { API } from './support/api';

/**
 * Chat inbox and thread against the real API. The guest side is seeded through
 * the storefront REST endpoint so the spec exercises the same payload the widget
 * sends, without needing the storefront host.
 */
test('chat inbox shows a guest conversation, replies and keeps filters in the URL', async ({
  page,
  request,
}) => {
  const guestToken = `e2e-chat-guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const body = `پیام تست گفتگو ${Date.now()}`;
  const reply = `پاسخ پشتیبانی ${Date.now()}`;

  const seeded = await request.post(`${API}/chat/messages`, {
    headers: { 'X-Chat-Token': guestToken },
    data: { body },
  });
  expect(seeded.ok()).toBeTruthy();
  const message = (await seeded.json()) as { conversationId: string };

  await page.goto('/chat');
  const row = page.locator('a[href^="/chat/"]').filter({ hasText: body });
  await expect(row).toBeVisible();
  await row.click();

  await expect(page).toHaveURL(new RegExp(`/chat/${message.conversationId}$`));
  await expect(page.locator('#chat-thread-messages')).toContainText(body);

  await page.fill('#chat-reply', reply);
  await page.getByRole('button', { name: 'ارسال' }).click();
  await expect(page.locator('#chat-thread-messages')).toContainText(reply);

  await page.goto('/chat');
  await page.getByRole('button', { name: 'خوانده‌نشده' }).click();
  await expect(page).toHaveURL(/unread=1/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'خوانده‌نشده' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const trigger = page.getByRole('button', { name: 'تنظیمات ویجت' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
});
