// src/app/features/banners/models/section-lookup.model.ts
//
// Types only. The two lists the carousel dialog needs, trimmed to the fields
// the select renders. The full category/brand models live in their own
// features; a feature may not import another feature's models.

import type { EntityId } from '@shared/models';

/** One row of `GET /categories`, as the carousel dialog reads it. */
export interface CategoryLookupRow {
  readonly id: EntityId;
  readonly name: string;
  readonly parentId?: EntityId | null;
  readonly isActive?: boolean;
  /** The shop's «بدون دسته‌بندی» bucket; never offered as a carousel source. */
  readonly isDefault?: boolean;
}

/** One row of `GET /brands`, as the carousel dialog reads it. */
export interface BrandLookupRow {
  readonly id: EntityId;
  readonly name: string;
  readonly isActive?: boolean;
}

/**
 * One row of `GET /admin/collections?isActive=true`, as the carousel dialog
 * reads it (BO-CL-10). The collections feature owns the full model; a feature
 * may not import another feature's types.
 */
export interface CollectionLookupRow {
  readonly id: EntityId;
  readonly name: string;
  readonly type: 'manual' | 'automatic';
}
