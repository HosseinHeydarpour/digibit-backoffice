// src/app/features/banners/home-section-meta.ts
//
// The runtime half of the section vocabulary: Persian labels, PrimeIcons and the
// fixed/custom split. It lives outside `models/` because that folder is types
// only, and every row, test and story reads the same table.

import type { HomeSectionType } from './models/home-section.model';

export interface HomeSectionMeta {
  readonly label: string;
  readonly icon: string;
  readonly fixed: boolean;
}

/**
 * The eleven fixed types in the storefront's default order, plus the one
 * repeatable type. The order is not decoration: it documents the seed the
 * backend migration writes and the order a reset restores.
 */
export const HOME_SECTION_TYPES: readonly HomeSectionType[] = [
  'slider',
  'features',
  'amazing',
  'categories',
  'incredible',
  'promos',
  'newest',
  'product-list',
  'popular',
  'brands',
  'blog',
  'product-carousel',
];

export const HOME_SECTION_META: Readonly<Record<HomeSectionType, HomeSectionMeta>> = {
  slider: { label: 'اسلایدر', icon: 'pi pi-images', fixed: true },
  features: { label: 'نوار خدمات', icon: 'pi pi-star', fixed: true },
  amazing: { label: 'پیشنهاد شگفت‌انگیز', icon: 'pi pi-percentage', fixed: true },
  categories: { label: 'دسته‌بندی‌ها', icon: 'pi pi-th-large', fixed: true },
  incredible: { label: 'تخفیف ویژه', icon: 'pi pi-tags', fixed: true },
  promos: { label: 'بنرهای میانی', icon: 'pi pi-image', fixed: true },
  newest: { label: 'جدیدترین محصولات', icon: 'pi pi-clock', fixed: true },
  'product-list': { label: 'لیست محصولات', icon: 'pi pi-list', fixed: true },
  popular: { label: 'محبوب‌ترین محصولات', icon: 'pi pi-heart', fixed: true },
  brands: { label: 'برندها', icon: 'pi pi-tag', fixed: true },
  blog: { label: 'آخرین مقالات', icon: 'pi pi-book', fixed: true },
  'product-carousel': { label: 'کاروسل محصول', icon: 'pi pi-clone', fixed: false },
};

export function homeSectionLabel(type: HomeSectionType): string {
  return HOME_SECTION_META[type].label;
}

export function homeSectionIcon(type: HomeSectionType): string {
  return HOME_SECTION_META[type].icon;
}

export function isFixedSectionType(type: HomeSectionType): boolean {
  return HOME_SECTION_META[type].fixed;
}

/**
 * The four fixed sections that may draw from one collection (BO-FX-01). The
 * rest are not product carousels: a banner slot or the category strip has no
 * product source to replace.
 */
export const COLLECTION_SECTION_TYPES: readonly HomeSectionType[] = [
  'amazing',
  'newest',
  'product-list',
  'popular',
];

export function supportsCollection(type: HomeSectionType): boolean {
  return COLLECTION_SECTION_TYPES.includes(type);
}
