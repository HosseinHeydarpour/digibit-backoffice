// src/app/features/products/product-create/seo-health.ts
//
// U-09's publish checklist. It reads the form and answers four questions the
// server will ask again on publish; it never calls the API and never blocks a
// save, because only brand and description are hard gates and those live on the
// server. The description rule copies it exactly: tags removed, then trimmed.

import { formatDigits } from '@shared/pipes/persian-digits.pipe';
import { seoLength } from '@shared/utils/seo';

/** The same 80 the publish gate uses. Shorter descriptions are refused there. */
export const DESCRIPTION_MIN = 80;

export type SeoHealthId = 'brand' | 'description' | 'imageAlt' | 'meta';

export interface SeoHealthRow {
  readonly id: SeoHealthId;
  readonly label: string;
  readonly ok: boolean;
  /** Says why, in both states: a bare red dot tells the admin nothing to fix. */
  readonly detail: string;
}

export interface SeoHealthInput {
  readonly brandId: string;
  readonly description: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  /** The gallery, reduced to the one thing this checklist asks: the alt text. */
  readonly images: readonly { readonly alt: string }[];
}

/**
 * The four rows, in the order they are fixed: the hard gates first, the
 * warnings after.
 *
 * TRACE — «هدفون سونی» with a brand, a 60-character description, one image with
 * alt and both meta fields answered:
 *
 *   1. `brand` ok, `description` fails (`۶۰ از ۸۰ کاراکتر`), `imageAlt` ok,
 *      `meta` ok.
 *   2. The page prints one «نیاز به کار» pill and the summary reads «۱ مورد
 *      مانده» instead of «آماده انتشار».
 */
export function buildSeoHealth(input: SeoHealthInput): readonly SeoHealthRow[] {
  const descriptionLength = visibleLength(input.description);
  const withAlt = input.images.filter((image) => image.alt.trim() !== '').length;
  const hasMeta = input.seoTitle.trim() !== '' && input.seoDescription.trim() !== '';

  return [
    {
      id: 'brand',
      label: 'برند محصول',
      ok: input.brandId !== '',
      detail: input.brandId !== '' ? 'برند انتخاب شده است.' : 'برندی برای محصول انتخاب نشده است.',
    },
    {
      id: 'description',
      label: 'توضیحات محصول',
      ok: descriptionLength >= DESCRIPTION_MIN,
      detail:
        descriptionLength >= DESCRIPTION_MIN
          ? 'طول توضیحات به حد لازم می‌رسد.'
          : `${formatDigits(descriptionLength)} از ${formatDigits(DESCRIPTION_MIN)} کاراکتر.`,
    },
    {
      id: 'imageAlt',
      label: 'متن جایگزین تصویر',
      ok: withAlt > 0,
      detail:
        withAlt > 0
          ? `${formatDigits(withAlt)} تصویر متن جایگزین دارد.`
          : 'هیچ تصویری متن جایگزین (alt) ندارد.',
    },
    {
      id: 'meta',
      label: 'عنوان و توضیح سئو',
      ok: hasMeta,
      detail: hasMeta ? 'هر دو نوشته شده‌اند.' : 'عنوان یا توضیح سئو خالی است.',
    },
  ];
}

/** The API's measurement: tags dropped, then trimmed, counted as code points. */
function visibleLength(value: string): number {
  return seoLength(value.replace(/<[^>]+>/g, ''));
}
