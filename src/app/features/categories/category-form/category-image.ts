// src/app/features/categories/category-form/category-image.ts
//
// The pure category-image rules (BO-G02).
//
// The form, its spec and the story need the same size, the same three MIME types
// and the same Persian sentences.

/** The server's hard limit; the client only makes the failure immediate. */
export const MAX_CATEGORY_IMAGE_SIZE = 1 * 1024 * 1024;

/** Exactly the formats the media endpoint accepts for a category tile. */
export const ACCEPTED_CATEGORY_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** The `accept` attribute; one string because that is what an `<input>` reads. */
export const CATEGORY_IMAGE_ACCEPT = ACCEPTED_CATEGORY_IMAGE_TYPES.join(',');

/** The field hint, derived from the same numbers as the validation. */
export const CATEGORY_IMAGE_HINT = 'PNG، JPG یا WebP تا ۱ مگابایت';

/** Why `validateCategoryImageFile` rejected a file. `null` means "accepted". */
export type CategoryImageError = 'type' | 'size';

export function validateCategoryImageFile(file: File): CategoryImageError | null {
  if (!ACCEPTED_CATEGORY_IMAGE_TYPES.some((type) => type === file.type)) {
    return 'type';
  }

  if (file.size > MAX_CATEGORY_IMAGE_SIZE) {
    return 'size';
  }

  return null;
}

/** The Persian sentence for one rejected file — the message lives with the rule. */
export function categoryImageErrorMessage(file: File, error: CategoryImageError): string {
  if (error === 'type') {
    return `فقط فایل PNG، JPG یا WebP مجاز است. «${file.name}» را انتخاب کردید.`;
  }

  return `حجم فایل بیشتر از ۱ مگابایت است. («${file.name}»)`;
}

/** The tile's alt text; a nameless draft still gets a usable sentence. */
export function categoryImageAlt(name: string): string {
  const trimmed = name.trim();

  return trimmed === '' ? 'تصویر دسته‌بندی' : `تصویر دسته‌بندی ${trimmed}`;
}
