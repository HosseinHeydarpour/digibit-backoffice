// src/app/features/products/product-create/profit.ts
//
// Purchase price and profit summary for the product form.
//
// WHY A PURE MODULE
// -----------------
// Two rules would otherwise hide inside the component and drift from the API:
// the "site price" is the cheapest variant's effective price (discount when set,
// otherwise price), exactly what ProductDtoAsync reports as `price`; and profit
// is sale price minus purchase price, with the percentage measured against the
// purchase price. Keeping both pure lets the spec pin the edge cases (no
// variants, discounts, loss, missing purchase price) without a TestBed.

import type { AbstractControl, FormArray } from '@angular/forms';

/** What the purchase tab prints. Null fields mean "cannot be computed yet". */
export interface ProfitSummary {
  /** Cheapest effective variant price, or the base price when there are no variants. */
  readonly salePrice: number;
  /** Entered purchase price, or null when empty/zero. */
  readonly purchasePrice: number | null;
  /** salePrice - purchasePrice, or null when the purchase price is unknown. */
  readonly profit: number | null;
  /** Rounded profit / purchasePrice * 100, or null when the purchase price is unknown. */
  readonly percent: number | null;
}

function effectiveVariantPrice(group: AbstractControl): number | null {
  const rawPrice = Number(group.get('price')?.value);
  const rawDiscount = group.get('discountPrice')?.value;
  const discount =
    rawDiscount === null || rawDiscount === undefined || rawDiscount === ''
      ? null
      : Number(rawDiscount);
  const effective = discount !== null && Number.isFinite(discount) ? discount : rawPrice;

  return Number.isFinite(effective) && effective > 0 ? effective : null;
}

/**
 * The price the storefront advertises for the product.
 *
 * TRACE: variants [{ price: 2_100_000, discountPrice: null }, { price: 2_400_000,
 * discountPrice: 1_900_000 }] → 1_900_000. With no valid variant price the base
 * price is used; when that is zero too the answer is 0 and the summary shows no
 * calculated profit.
 */
export function siteSalePrice(variants: FormArray, basePrice: number): number {
  let cheapest: number | null = null;

  for (const group of variants.controls) {
    const effective = effectiveVariantPrice(group);

    if (effective !== null && (cheapest === null || effective < cheapest)) {
      cheapest = effective;
    }
  }

  if (cheapest !== null) {
    return cheapest;
  }

  const fallback = Number(basePrice);

  return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
}

/**
 * Build the summary from the purchase price control and the live sale price.
 *
 * A missing, zero or non-numeric purchase price leaves profit and percent null:
 * hiding the numbers is honest, dividing by zero would print infinity.
 */
export function profitSummary(
  purchasePrice: number | null | undefined,
  salePrice: number,
): ProfitSummary {
  const purchase =
    typeof purchasePrice === 'number' && Number.isFinite(purchasePrice) && purchasePrice > 0
      ? purchasePrice
      : null;

  if (purchase === null) {
    return { salePrice, purchasePrice: null, profit: null, percent: null };
  }

  const profit = salePrice - purchase;

  return {
    salePrice,
    purchasePrice: purchase,
    profit,
    percent: Math.round((profit / purchase) * 100),
  };
}
