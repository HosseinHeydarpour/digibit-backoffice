// src/app/features/banners/models/home-section.model.ts
//
// Types only. The labels, icons and the fixed/custom split are runtime values in
// `home-section-meta.ts`, beside the components that read them.

import type { EntityId } from '@shared/models';

/**
 * The closed set of section types the storefront switch knows. The eleven
 * fixed types must appear exactly once; `product-carousel` is the only type the
 * panel may create or remove.
 */
export type HomeSectionType =
  | 'slider'
  | 'features'
  | 'amazing'
  | 'categories'
  | 'incredible'
  | 'promos'
  | 'newest'
  | 'product-list'
  | 'popular'
  | 'brands'
  | 'blog'
  | 'product-carousel';

/** The product query a custom carousel runs. Mirrors `HomeLayoutValidation`. */
export type CarouselSource = 'newest' | 'popular' | 'category' | 'brand';

/** Stored verbatim in the section's `config` JSON. */
export interface HomeSectionConfig {
  /** Kept as a fallback when `collectionId` is absent. */
  readonly source?: CarouselSource;
  readonly categoryId?: EntityId | null;
  readonly brandId?: EntityId | null;
  /** Drawn from this collection when set; the source fields are then ignored. */
  readonly collectionId?: EntityId | null;
  /** Required by a custom carousel, absent from a fixed section's config. */
  readonly count?: number;
}

/** One row as the admin layout endpoint returns it, in display order. */
export interface HomeSection {
  readonly id: EntityId;
  readonly type: HomeSectionType;
  /**
   * A custom carousel owns its title. A fixed section may also override its
   * default heading; empty means "render the partial's own title". The limits
   * differ: 60 for a custom carousel, 80 for a fixed one.
   */
  readonly title: string | null;
  readonly subtitle: string | null;
  readonly isVisible: boolean;
  readonly order: number;
  readonly config: HomeSectionConfig | null;
}

/** One row of a layout save. The server assigns `order` from the array. */
export interface HomeSectionInput {
  /** Existing rows keep their id; a new custom row sends `null`. */
  readonly id: EntityId | null;
  readonly type: HomeSectionType;
  readonly title: string | null;
  readonly subtitle: string | null;
  readonly isVisible: boolean;
  readonly config: HomeSectionConfig | null;
}

/** The admin layout endpoint's response. */
export interface HomeLayout {
  readonly sections: readonly HomeSection[];
}

/** The whole ordered layout sent in one PUT. */
export interface HomeLayoutInput {
  readonly sections: readonly HomeSectionInput[];
}
