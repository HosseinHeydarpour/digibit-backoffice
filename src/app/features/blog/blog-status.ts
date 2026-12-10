import type { BadgeSeverity } from '@shared/models';

import type { BlogPostStatus } from './models/blog.model';

export const BLOG_STATUS_META: Record<BlogPostStatus, { label: string; severity: BadgeSeverity }> =
  {
    draft: { label: 'پیش‌نویس', severity: 'secondary' },
    scheduled: { label: 'زمان‌بندی‌شده', severity: 'warn' },
    published: { label: 'منتشرشده', severity: 'success' },
  };

/** The badge follows the EFFECTIVE state: a due scheduled post is live. */
export function blogStatusMeta(status: BlogPostStatus): {
  label: string;
  severity: BadgeSeverity;
} {
  return BLOG_STATUS_META[status] ?? BLOG_STATUS_META['draft'];
}

/** A scheduled post's remaining time, in whole minutes; null when not scheduled. */
export function minutesUntil(publishedAt: number | null, now = Date.now()): number | null {
  if (publishedAt === null) {
    return null;
  }

  return Math.max(0, Math.ceil((publishedAt - now) / 60_000));
}
