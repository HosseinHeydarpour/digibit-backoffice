// src/app/features/categories/category-health.ts
//
// U-09's category warnings: the two content gaps the tree can judge from the
// row it already has. A category with no description has no text on its public
// page; one with no SEO title leaves the storefront on the generated title.
//
// WHY `undefined` IS NOT "EMPTY"
// ------------------------------
// `seoTitle` is optional in `CategoryNode` so an API that predates U-08 still
// hydrates the form. An omitted field means "not answered", not "empty": a chip
// there would accuse a category the server never judged. `description` is
// required, so an empty string is a real answer.

import type { CategoryNode } from './models/category.model';

export type CategoryHealthId = 'description' | 'seo';

export interface CategoryHealthFlag {
  readonly id: CategoryHealthId;
  readonly label: string;
  readonly icon: string;
}

/**
 * The chips one category row earns, in reading order.
 *
 * TRACE — the tree answers `{ description: '', seoTitle: '' }`:
 *
 *   1. `description` fails → «بدون متن».
 *   2. `seoTitle` is present and empty → «سئو ناقص».
 *   3. A row with `{ description: 'لوازم برقی', seoTitle: undefined }` (an older
 *      API) gets neither chip: nothing is known about its SEO title.
 */
export function categoryHealth(
  node: Pick<CategoryNode, 'description' | 'seoTitle'>,
): readonly CategoryHealthFlag[] {
  const flags: CategoryHealthFlag[] = [];

  if (node.description.trim() === '') {
    flags.push({ id: 'description', label: 'بدون متن', icon: 'pi pi-align-right' });
  }

  if (node.seoTitle !== undefined && node.seoTitle.trim() === '') {
    flags.push({ id: 'seo', label: 'سئو ناقص', icon: 'pi pi-search' });
  }

  return flags;
}
