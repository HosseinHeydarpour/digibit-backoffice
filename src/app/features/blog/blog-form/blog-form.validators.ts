import type { AbstractControl, ValidationErrors } from '@angular/forms';

export const BLOG_TITLE_MIN = 5;
export const BLOG_TITLE_MAX = 160;
export const BLOG_SUMMARY_MAX = 320;
export const BLOG_SEO_TITLE_MAX = 70;
export const BLOG_SEO_DESCRIPTION_MAX = 160;
export const BLOG_SLUG_MAX = 80;
export const BLOG_CONTENT_MAX = 60_000;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function blogTitleValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();

  if (value.length === 0) {
    return { required: true };
  }

  if (value.length < BLOG_TITLE_MIN) {
    return { minlength: { requiredLength: BLOG_TITLE_MIN, actualLength: value.length } };
  }

  if (value.length > BLOG_TITLE_MAX) {
    return { maxlength: { requiredLength: BLOG_TITLE_MAX, actualLength: value.length } };
  }

  return null;
}

export function blogSlugValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();

  if (value.length === 0) {
    return { required: true };
  }

  if (value.length > BLOG_SLUG_MAX) {
    return { maxlength: { requiredLength: BLOG_SLUG_MAX, actualLength: value.length } };
  }

  return SLUG_PATTERN.test(value) ? null : { pattern: true };
}

export function blogSummaryValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();

  return value.length > BLOG_SUMMARY_MAX
    ? { maxlength: { requiredLength: BLOG_SUMMARY_MAX, actualLength: value.length } }
    : null;
}

/** Plain text length of an HTML body, used for the «too short to publish» rule. */
export function blogTextLength(html: string): number {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim().length;
}

/**
 * The publish gate. Drafts may be incomplete, but publishing promises the site
 * a cover, a category and a body — the server repeats these rules, and the
 * client copy exists so the button can explain itself before a round trip.
 */
export function publishBlocker(input: {
  readonly title: string;
  readonly contentHtml: string;
  readonly categoryId: string;
  readonly coverMediaAssetId: string | null;
}): string | null {
  if (input.title.trim().length < BLOG_TITLE_MIN) {
    return `عنوان باید حداقل ${BLOG_TITLE_MIN} کاراکتر باشد.`;
  }

  if (blogTextLength(input.contentHtml) < 20) {
    return 'متن مقاله برای انتشار خیلی کوتاه است.';
  }

  if (input.categoryId === '') {
    return 'برای انتشار، یک دسته انتخاب کنید.';
  }

  if (!input.coverMediaAssetId) {
    return 'برای انتشار، تصویر کاور انتخاب کنید.';
  }

  return null;
}
