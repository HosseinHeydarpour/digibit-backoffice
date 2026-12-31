import { FormBuilder } from '@angular/forms';

import { createVariantArray, createVariantGroup } from '../product-variants/variant-form';

import { profitSummary, siteSalePrice } from './profit';

describe('product profit summary', () => {
  const fb = new FormBuilder();

  it('falls back to the base price when there are no usable variants', () => {
    const variants = createVariantArray(fb);

    expect(siteSalePrice(variants, 2_100_000)).toBe(2_100_000);
    expect(siteSalePrice(variants, 0)).toBe(0);
  });

  it('uses the cheapest effective variant price, including a discount', () => {
    const variants = createVariantArray(fb);
    variants.push(
      createVariantGroup(fb, { basePrice: 2_100_000, seed: { sku: 'A', price: 2_100_000 } }),
    );
    variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: { sku: 'B', price: 2_400_000, discountPrice: 1_900_000 },
      }),
    );

    expect(siteSalePrice(variants, 2_100_000)).toBe(1_900_000);
  });

  it('computes profit and percentage against the purchase price', () => {
    expect(profitSummary(1_500_000, 2_100_000)).toEqual({
      salePrice: 2_100_000,
      purchasePrice: 1_500_000,
      profit: 600_000,
      percent: 40,
    });
  });

  it('reports a loss with a negative amount and percentage', () => {
    expect(profitSummary(2_500_000, 2_000_000)).toEqual({
      salePrice: 2_000_000,
      purchasePrice: 2_500_000,
      profit: -500_000,
      percent: -20,
    });
  });

  it('leaves profit unset when the purchase price is empty or zero', () => {
    expect(profitSummary(null, 2_000_000)).toEqual({
      salePrice: 2_000_000,
      purchasePrice: null,
      profit: null,
      percent: null,
    });
    expect(profitSummary(0, 2_000_000).profit).toBeNull();
  });
});
