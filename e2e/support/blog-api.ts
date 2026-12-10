import type { APIRequestContext } from '@playwright/test';

import { API } from './api';

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

/**
 * One active article category for the blog form. The first existing one is
 * reused so consecutive runs do not fill the list with duplicates.
 */
export async function ensureBlogCategory(
  request: APIRequestContext,
  token: string,
): Promise<string> {
  const response = await request.get(`${API}/admin/blog/categories`, {
    headers: bearer(token),
  });

  if (!response.ok()) {
    throw new Error(`blog categories failed: ${response.status()} ${await response.text()}`);
  }

  const rows = (await response.json()) as Array<{ id: string; isActive: boolean }>;
  const active = rows.find((row) => row.isActive);

  if (active) {
    return active.id;
  }

  const created = await request.post(`${API}/admin/blog/categories`, {
    headers: bearer(token),
    data: { name: 'راهنمای خرید', slug: `e2e-blog-${Date.now()}`, isActive: true },
  });

  if (!created.ok()) {
    throw new Error(`blog category create failed: ${created.status()} ${await created.text()}`);
  }

  return ((await created.json()) as { id: string }).id;
}

/** Remove an article so a repeated local run starts clean. */
export async function deleteBlogPost(
  request: APIRequestContext,
  token: string,
  id: string,
): Promise<void> {
  await request.delete(`${API}/admin/blog/posts/${id}`, { headers: bearer(token) });
}
