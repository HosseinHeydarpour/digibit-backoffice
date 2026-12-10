// src/app/features/collections/models/collection.model.ts
//
// Types only. A collection is membership, not a discount: it groups products,
// and phase 4's promotion points at it. That is why no price field exists here.

import type { EntityId } from '@shared/models';

/** A manual collection owns an ordered list; an automatic one owns conditions. */
export type CollectionType = 'manual' | 'automatic';

/** `all` requires every condition; `any` needs one. */
export type CollectionMatch = 'all' | 'any';

/** The order an automatic collection resolves in. `manual` belongs to manual. */
export type CollectionSort = 'manual' | 'newest' | 'priceAsc' | 'priceDesc';

/** The fields BE-CL-04 can evaluate on a product. */
export type CollectionConditionField =
  'brand' | 'category' | 'price' | 'stock' | 'status' | 'name' | 'createdAt';

/** The operators BE-CL-04 implements. `between` reads `value2` as its end. */
export type CollectionConditionOperator =
  'is' | 'isNot' | 'contains' | 'greaterThan' | 'lessThan' | 'between';

export interface CollectionCondition {
  readonly field: CollectionConditionField;
  readonly operator: CollectionConditionOperator;
  /** An id, a number, a status or a Gregorian `YYYY-MM-DD` date. */
  readonly value: string | number | null;
  /** Only `between`: the inclusive end. */
  readonly value2?: string | number | null;
}

/** A product as the picker and a preview sample need it. */
export interface CollectionProduct {
  readonly id: EntityId;
  readonly name: string;
  readonly price: number;
  readonly status: string;
  readonly slug?: string;
  readonly image?: string | null;
}

/** One row of a manual collection, in display order. */
export interface CollectionItem {
  readonly productId: EntityId;
  readonly name: string;
  readonly displayOrder: number;
  readonly price?: number;
  readonly status?: string;
  readonly slug?: string;
  readonly image?: string | null;
}

/** The list endpoint's row — no conditions and no items. */
export interface CollectionListItem {
  readonly id: EntityId;
  readonly name: string;
  readonly slug: string;
  readonly type: CollectionType;
  readonly match: CollectionMatch;
  readonly sort: CollectionSort;
  readonly isActive: boolean;
  readonly productCount: number;
  readonly updatedAt: number;
}

/** The detail endpoint's answer. */
export interface Collection {
  readonly id: EntityId;
  readonly name: string;
  readonly slug: string;
  readonly type: CollectionType;
  readonly conditions: readonly CollectionCondition[];
  readonly match: CollectionMatch;
  readonly sort: CollectionSort;
  readonly isActive: boolean;
  readonly productCount: number;
  readonly items: readonly CollectionItem[];
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** The create/update body. Items travel through their own PUT. */
export interface CollectionInput {
  readonly name: string;
  readonly slug: string;
  readonly type: CollectionType;
  readonly match: CollectionMatch;
  readonly sort: CollectionSort;
  readonly isActive: boolean;
  readonly conditions: readonly CollectionCondition[];
}

export interface CollectionQuery {
  readonly query?: string;
  readonly type?: CollectionType | '';
  readonly isActive?: boolean;
  readonly page?: number;
  readonly pageSize?: number;
}

/** The automatic preview: a count and at most ten sample products. */
export interface CollectionPreview {
  readonly count: number;
  readonly products: readonly CollectionProduct[];
}
