// src/app/features/products/models/product.model.ts
//
// TYPES ONLY.
//
// Same cross-chunk rule as the dashboard's models: a runtime value exported from
// a `features/*/models/` file can read back as `undefined` when the module is
// reachable from two chunks. So the COLUMNS array, the status table and the
// fixtures live NEXT TO THEIR COMPONENT (or in the service), not here — this
// file holds only what the compiler erases.
//
// BO-F05 owns the full product contract: the list row, the detail record, the
// variants, the gallery and the query DTO that BO-F03/F04 serialise into the URL.

import type { EntityId, SortOrder } from '@shared/models';

/** Lifecycle of a product. Mirrors the add-product form's وضعیت + the F06 toggle. */
export type ProductStatus = 'published' | 'draft' | 'inactive';

/**
 * The three columns the API is allowed to sort by.
 *
 * A closed union rather than `string`: `buildQuery` writes this value straight
 * into the query string, and a typo would reach the server as an unknown sort
 * instead of failing at compile time.
 */
export type ProductSortField = 'name' | 'price' | 'stock' | 'createdAt';

/**
 * One image in the product gallery (BO-F11).
 *
 * `order` is stored on the server rather than inferred from the array index, so
 * a reorder is one PATCH and two clients agree on what the cover is.
 */
export interface ProductImage {
  readonly id: EntityId;
  readonly url: string;
  readonly alt: string;
  readonly isPrimary: boolean;
  readonly order: number;
}

/**
 * One sellable variation of a product (BO-F10).
 *
 * `attributes` is an open map (`{ رنگ: 'مشکی', سایز: 'L' }`) because phase 1
 * lets the admin define the keys; a closed `{ color, size }` shape would have to
 * be migrated as soon as a third key is needed.
 */
export interface ProductVariant {
  readonly id: EntityId;
  readonly sku: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly price: number;
  /** Optional sale price; null/absent means the variant sells at `price`. */
  readonly discountPrice?: number | null;
  readonly stock: number;
  /** First variant image; kept for older API responses and the product page. */
  readonly imageUrl: string | null;
  /** Every image uploaded for this variant, in display order. */
  readonly imageUrls?: readonly string[];
  /** Alt text aligned with `imageUrls` by position. */
  readonly imageAlts?: readonly string[];
}

/** One row of `GET /products/:id/audit` (UI-022). */
export interface ProductAuditEntry {
  readonly id: EntityId;
  readonly variantId: EntityId | null;
  readonly action: string;
  /** JSON text as recorded; `null` for a create. */
  readonly oldValue: string | null;
  /** JSON text as recorded; `null` for a delete. */
  readonly newValue: string | null;
  readonly userName: string | null;
  readonly createdAt: number;
}

/**
 * The full product record, as `GET /products/:id` returns it (BO-F05, used by
 * BO-F14's edit resolver).
 *
 * `categoryName`/`brandName` are flattened next to their ids: the edit form needs
 * the label without a second request, and the list already speaks that shape.
 */
export interface Product {
  readonly id: EntityId;
  readonly name: string;
  readonly slug: string;
  readonly sku: string;
  readonly categoryId: EntityId;
  readonly categoryName: string;
  readonly brandId: EntityId | null;
  readonly brandName: string | null;
  readonly shortDescription: string;
  readonly description: string;
  /**
   * Admin-written meta text (U-08). Optional because an API that predates the
   * column answers without it; empty means the storefront keeps the title and
   * description it already generates.
   */
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  /** Price in TOMAN (the smallest unit the panel prints, formatted by `toman`). */
  readonly price: number;
  /**
   * Admin-only purchase cost in TOMAN; null/absent means it has not been recorded.
   * The storefront payload never carries it.
   */
  readonly purchasePrice?: number | null;
  /** Total stock across variants; the API owns the sum (BO-F12). */
  readonly stock: number;
  readonly lowStockThreshold: number;
  readonly status: ProductStatus;
  readonly images: readonly ProductImage[];
  readonly variants: readonly ProductVariant[];
  /** Epoch ms — the table formats it through `persianDate`. */
  readonly createdAt: number;
  readonly updatedAt?: number;
}

/**
 * One row of the products list (BO-F02, filled by BO-F05's paged endpoint).
 *
 * Deliberately narrower than `Product`: the table never needs the description,
 * the gallery or the variant array, and downloading them for 20 rows would make
 * the list heavier than the edit page. `sku` is optional because the F02 table
 * does not render it, while BO-F03 lets the user search by it.
 */
export interface ProductListItem {
  readonly id: EntityId;
  readonly name: string;
  readonly sku?: string;
  readonly categoryName: string;
  readonly brandName: string;
  /** Price in TOMAN (the smallest unit the table prints, formatted by `toman`). */
  readonly price: number;
  readonly stock: number;
  /**
   * The product's own warning line (BO-F12).
   *
   * Required, not optional: the row's «کم‌موجودی» badge is `stock <= this`, and a
   * missing value would silently print a healthy row for a product that is
   * running out. The API owns the number; the table only compares.
   */
  readonly lowStockThreshold: number;
  /**
   * How many sellable variants the product has (BO-F15).
   *
   * The delete dialog needs it: deleting a product takes its variants with it,
   * so the user is told how many before confirming. Zero is a real answer (a
   * simple product), which is why the field is required and the dialog branches
   * on it instead of treating a missing count as "none".
   */
  readonly variantsCount: number;
  readonly status: ProductStatus;
  /**
   * U-09: the three SEO problems, answered by the server per row.
   *
   * Optional because an API that predates the flags answers without them: the
   * panel then renders no chips and the «نیازمند سئو» filter finds nothing —
   * the honest degradation. The client never derives these from a list row:
   * the row does not carry the description or the meta fields it would need.
   */
  readonly missingBrand?: boolean;
  /** True when the description (tags stripped, then trimmed) is under 80 characters. */
  readonly shortDescription?: boolean;
  /** True when the SEO title or the SEO description is empty. */
  readonly missingSeo?: boolean;
  /** Epoch ms — the table formats it through `persianDate`. */
  readonly createdAt: number;
}

/**
 * The answer of `GET /products/slug-check` (BO-F16).
 *
 * `suggestion` is always a usable slug: when the asked one is free it is the
 * same string back, so the UI never has to build one itself (the server owns the
 * catalogue and therefore the numbering).
 */
export interface SlugCheck {
  readonly available: boolean;
  readonly suggestion: string;
}

/** A category choice for the list filter (BO-F03) and the product form (BO-F09). */
export interface ProductCategoryOption {
  readonly id: EntityId;
  readonly name: string;
  /** Parent category, used to render the full path in the product form (BO-F09). */
  readonly parentId?: EntityId | null;
  readonly isActive?: boolean;
  /** True when the category page carries a noindex meta (U-13). */
  readonly noIndex?: boolean;
}

/** A brand choice for the list filter (BO-F03) and the product form (BO-F09). */
export interface ProductBrandOption {
  readonly id: EntityId;
  readonly name: string;
  readonly logo?: string | null;
  readonly isActive?: boolean;
}

/**
 * The filter + paging state BO-F03/F04 keep in the URL and hand to `list()`.
 *
 * Every field is optional: a missing field means "no filter", and `buildQuery`
 * drops null/undefined/empty instead of sending `?status=` to the server.
 */
export interface ProductQuery {
  /** Free text over name, slug and SKU. */
  readonly query?: string;
  readonly categoryId?: EntityId | null;
  readonly brandId?: EntityId | null;
  readonly status?: ProductStatus | null;
  /** U-09: only rows with at least one of the three SEO problems. */
  readonly needsSeo?: boolean;
  readonly page?: number;
  readonly pageSize?: number;
  readonly sort?: ProductSortField;
  readonly dir?: SortOrder;
}

/** One gallery image in a create/update payload (BO-F11). */
export interface ProductImageInput {
  readonly url: string;
  readonly alt: string;
  readonly isPrimary?: boolean;
  readonly order?: number;
}

/** One variant in a create/update payload (BO-F10). */
export interface ProductVariantInput {
  readonly sku: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly price: number;
  /**
   * Sale price. `null` clears the discount; omitting it from an update is what
   * used to wipe every saved discount (UI-002), so the form always sends the
   * field, even when there is no discount.
   */
  readonly discountPrice?: number | null;
  readonly stock: number;
  /** All images of this variant, in display order; empty when it has none. */
  readonly imageUrls: readonly string[];
  /** Alt text aligned with `imageUrls` by position; empty string when unset. */
  readonly imageAlts?: readonly string[];
}

/**
 * The payload `POST /products` accepts (BO-F13).
 *
 * `id`, `createdAt` and `updatedAt` are server-owned and deliberately absent:
 * sending them would let a client choose its own identity and clock.
 */
export interface CreateProductDto {
  readonly name: string;
  readonly slug: string;
  readonly sku: string;
  readonly categoryId: EntityId;
  readonly brandId: EntityId | null;
  readonly shortDescription: string;
  readonly description: string;
  /** The product form's SEO fields (U-08); empty is a valid value. */
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly price: number;
  /** Admin-only purchase cost in TOMAN; null/absent keeps the stored value on update. */
  readonly purchasePrice?: number | null;
  readonly stock: number;
  readonly lowStockThreshold: number;
  readonly status: ProductStatus;
  readonly variants?: readonly ProductVariantInput[];
  readonly images?: readonly ProductImageInput[];
}

/** `PUT /products/:id` accepts the same fields, all optional (BO-F14). */
export type UpdateProductDto = Partial<CreateProductDto>;

/**
 * A column descriptor: the header cell plus the layout/sort metadata the table
 * needs. Declared as data (not hard-coded in the template) so BO-F04 can turn a
 * header click into a sort without touching a single `<th>`.
 */
export interface ProductColumn {
  readonly field:
    'name' | 'categoryName' | 'brandName' | 'price' | 'stock' | 'status' | 'createdAt' | 'actions';
  readonly header: string;
  /** Tailwind layout classes for the `<th>`/`<td>` (responsive hiding, alignment). */
  readonly class?: string;
  /** Column width for `<th style="width:…">`. Optional — content-sized by default. */
  readonly width?: string;
  /** Declared by F02, wired by BO-F04 (sort header click). */
  readonly sortable?: boolean;
}
