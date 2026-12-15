// src/app/features/categories/models/category.model.ts
//
// The category tree, as the categories screen reads it (BO-G01).
//
// `children` is always an array — never `null`/`undefined` — so the template and
// the filter can walk it without a guard at every level. The API returns nested
// data (`GET /categories?tree=true`); the flat list the product form uses stays
// a separate endpoint, because a select needs a path, not a tree.

import type { EntityId } from '@shared/models';

/** One visible question and answer in the category page FAQ block (U-13). */
export interface CategoryFaq {
  readonly question: string;
  readonly answer: string;
}

/** One node of the category tree. */
export interface CategoryNode {
  readonly id: EntityId;
  /** The parent this node sits under; `null` at the root (needed by BO-G03). */
  readonly parentId: EntityId | null;
  readonly name: string;
  readonly slug: string;
  /** PrimeIcons class, e.g. `pi pi-pen-to-square`; used by the mega menu. */
  readonly icon: string | null;
  /** Uploaded image URL shown by the home category tiles and the category strip. */
  readonly image: string | null;
  /**
   * Alt text for `image` (U-11). Optional because an API that predates the
   * column answers without it; `null` means the storefront falls back to the
   * category name.
   */
  readonly imageAlt?: string | null;
  /** Sort key inside one parent; the API already returns the list sorted. */
  readonly order: number;
  readonly isActive: boolean;
  /** Free text the form edits; the tree does not print it (BO-G02). */
  readonly description: string;
  /**
   * Admin-written meta text (U-08). Optional because an API that predates the
   * column answers without it; empty means the storefront keeps its generated
   * title and description.
   */
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  /** Up to three visible FAQs rendered on the category page (U-13). */
  readonly faqs?: readonly CategoryFaq[];
  /** When true the category page stays out of Google's index (U-13). */
  readonly noIndex?: boolean;
  /** How many products sit directly in this category (not in its children). */
  readonly productCount: number;
  /**
   * The shop's fallback bucket («بدون دسته‌بندی»): products of a deleted category
   * land here, so it cannot be deleted (BO-G04). Optional because a backend that
   * predates the flag answers without it and every node is then deletable.
   */
  readonly isDefault?: boolean;
  readonly children: readonly CategoryNode[];
}

/**
 * The answer to `PATCH /categories/:id/status` (BO-G07).
 *
 * Only the flag changes, so the server does not resend the tree node — the tree
 * shape carries `children` and `productCount` the status endpoint never computes.
 */
export interface CategoryStatus {
  readonly id: EntityId;
  readonly isActive: boolean;
}

/** The body a create/update sends (BO-G02). Parent selection is BO-G03. */
export interface CategoryInput {
  readonly name: string;
  readonly slug: string;
  readonly icon: string | null;
  readonly image: string | null;
  /** Alt text for the category image (U-11); empty clears the stored value. */
  readonly imageAlt: string;
  readonly order: number;
  readonly isActive: boolean;
  readonly description: string;
  /** The category form's SEO fields (U-08); empty is a valid value. */
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly parentId: EntityId | null;
  /** Up to three visible FAQs; the API validates both halves of each row (U-13). */
  readonly faqs?: readonly CategoryFaq[];
  /** Keeps the category page out of Google's index until it has real content (U-13). */
  readonly noIndex?: boolean;
}

/**
 * What a delete does with the sub-categories (BO-G04).
 *
 * `transfer` gives them to the deleted node's parent and keeps their products;
 * `cascade` deletes the whole branch. It is a closed union rather than a string
 * so a typo in the dialog cannot reach the API as an unknown strategy.
 */
export type CategoryDeleteStrategy = 'transfer' | 'cascade';
