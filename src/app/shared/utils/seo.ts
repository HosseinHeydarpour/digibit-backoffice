// src/app/shared/utils/seo.ts
//
// The product and category forms' SEO limits and length meter (U-08), plus the
// shared alt-text cap for a category image and a blog cover (U-11).
//
// WHY ONE COPY
// ------------
// Both forms edit the same two fields and show the same meter. The hard caps are
// the API's (70 / 160) and the softer "long" line is the SERP's own cut (60 /
// 155). Two copies of those four numbers drift the day one of them is tuned, and
// one form would then accept a value the server rejects or warn about a value the
// other form calls fine.

import type { AbstractControl, ValidationErrors } from '@angular/forms';

/** The API rejects anything longer; the form must not even send it. */
export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 160;

/**
 * Hard cap for a category image's or a blog cover's alt text (U-11). The server
 * counts code points after trim — the same measure as `seoLength` — and
 * `ProductImage.Alt` keeps its own 300, so this number is only these two fields.
 */
export const IMAGE_ALT_MAX = 200;

/** Past this the counter turns amber: saveable, but longer than a SERP prints. */
export const SEO_TITLE_LONG = 60;
export const SEO_DESCRIPTION_LONG = 155;

/** Green while comfortable, amber past the SERP cut, red past the API cap. */
export type SeoLengthTone = 'ok' | 'long' | 'over';

/**
 * Length as the API measures it: leading/trailing space does not count and a
 * surrogate pair is one character, not two.
 */
export function seoLength(value: string | null | undefined): number {
  return Array.from((value ?? '').trim()).length;
}

/** Which colour the counter wears at this length. */
export function seoLengthTone(length: number, long: number, max: number): SeoLengthTone {
  if (length > max) {
    return 'over';
  }

  return length > long ? 'long' : 'ok';
}

/**
 * Optional text with a hard cap. Empty is valid: the storefront then keeps the
 * title/description it already generates (contract U-08).
 */
export function seoLengthValidator(
  max: number,
): (control: AbstractControl) => ValidationErrors | null {
  return (control) => {
    const length = seoLength(control.value);

    return length > max ? { maxlength: { requiredLength: max, actualLength: length } } : null;
  };
}

/** The three counter colours, shared so both forms print the same palette. */
export const SEO_TONE_CLASS: Readonly<Record<SeoLengthTone, string>> = {
  ok: 'text-green-700 dark:text-green-400',
  long: 'text-amber-700 dark:text-amber-400',
  over: 'text-red-600 dark:text-red-400',
};
