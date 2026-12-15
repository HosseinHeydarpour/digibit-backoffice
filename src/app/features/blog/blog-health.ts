import type { BlogPostListItem } from './models/blog.model';

/**
 * U-09: an article whose SEO title or description is still empty. The list row
 * carries only those two fields, so one chip covers both.
 */
export function blogSeoIncomplete(
  post: Pick<BlogPostListItem, 'seoTitle' | 'seoDescription'>,
): boolean {
  return post.seoTitle.trim() === '' || post.seoDescription.trim() === '';
}
