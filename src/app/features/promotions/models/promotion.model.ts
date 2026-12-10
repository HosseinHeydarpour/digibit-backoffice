// src/app/features/promotions/models/promotion.model.ts
//
// Types only. A promotion is an automatic discount with its own dates and a
// scope: every product, or the members of chosen collections. It never lives on
// a collection; a collection is only membership.

import type { EntityId } from '@shared/models';

export type PromotionKind = 'percentage' | 'fixed';

export type PromotionAppliesTo = 'all' | 'collections';

/** The list row. `overlapCount` is optional because not every backend sends it. */
export interface PromotionListItem {
  readonly id: EntityId;
  readonly name: string;
  readonly kind: PromotionKind;
  /** A percent (1..100) for `percentage`, an amount in Toman for `fixed`. */
  readonly value: number;
  readonly appliesTo: PromotionAppliesTo;
  readonly startsAt: number | null;
  readonly endsAt: number | null;
  readonly isActive: boolean;
  readonly collectionCount: number;
  readonly updatedAt: number;
  readonly overlapCount?: number;
}

/** The detail endpoint's answer: the row plus its target collection ids. */
export interface Promotion {
  readonly id: EntityId;
  readonly name: string;
  readonly kind: PromotionKind;
  readonly value: number;
  readonly appliesTo: PromotionAppliesTo;
  readonly startsAt: number | null;
  readonly endsAt: number | null;
  readonly isActive: boolean;
  readonly collectionIds: readonly EntityId[];
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly overlapCount?: number;
}

/** The create/update body. */
export interface PromotionInput {
  readonly name: string;
  readonly kind: PromotionKind;
  readonly value: number;
  readonly appliesTo: PromotionAppliesTo;
  readonly startsAt: number | null;
  readonly endsAt: number | null;
  readonly isActive: boolean;
  readonly collectionIds: readonly EntityId[];
}

export interface PromotionQuery {
  readonly query?: string;
  readonly isActive?: boolean | '';
  readonly page?: number;
  readonly pageSize?: number;
}

/** One active collection in the promotion's target picker. */
export interface PromotionCollectionOption {
  readonly id: EntityId;
  readonly name: string;
  readonly type: 'manual' | 'automatic';
}

/** One product caught by more than one active promotion. */
export interface PromotionOverlapProduct {
  readonly id: EntityId;
  readonly name: string;
  readonly slug?: string;
  readonly promotions: readonly { readonly id: EntityId; readonly name: string }[];
}

/** `GET /admin/promotions/overlaps`. */
export interface PromotionOverlap {
  readonly count: number;
  readonly products: readonly PromotionOverlapProduct[];
}
