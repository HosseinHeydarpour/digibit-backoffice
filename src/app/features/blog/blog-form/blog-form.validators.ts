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

/** Plain text of an HTML body with the common entities and tags removed. */
export function blogPlainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Plain text length of an HTML body, used for the «too short to publish» rule. */
export function blogTextLength(html: string): number {
  return blogPlainText(html).length;
}

export function blogWordCount(html: string): number {
  const text = blogPlainText(html);

  return text.length === 0 ? 0 : text.split(/\s+/).length;
}

/** Same 220 words per minute the storefront uses for the reading-time label. */
export function blogReadingMinutes(html: string): number {
  const words = blogWordCount(html);

  return words === 0 ? 0 : Math.max(1, Math.ceil(words / 220));
}

export interface BlogContentAudit {
  readonly h2Count: number;
  readonly internalLinks: number;
  readonly externalLinks: number;
  readonly imagesWithoutAlt: number;
  readonly wordCount: number;
}

/** Signals the SEO checklist reads from the article HTML. */
export function auditBlogHtml(html: string): BlogContentAudit {
  const h2Count = (html.match(/<h2\b/gi) ?? []).length;
  let internalLinks = 0;
  let externalLinks = 0;

  for (const match of html.matchAll(/<a\b[^>]*\bhref\s*=\s*"([^"]*)"/gi)) {
    const href = match[1].trim();

    if (href.startsWith('/') || href.startsWith('#')) {
      internalLinks += 1;
    } else if (/^https?:\/\//i.test(href)) {
      externalLinks += 1;
    }
  }

  let imagesWithoutAlt = 0;

  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const alt = match[0].match(/\balt\s*=\s*"([^"]*)"/i);

    if (!alt || alt[1].trim() === '') {
      imagesWithoutAlt += 1;
    }
  }

  return {
    h2Count,
    internalLinks,
    externalLinks,
    imagesWithoutAlt,
    wordCount: blogWordCount(html),
  };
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
