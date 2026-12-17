// src/app/features/banners/home-layout.ts
//
// The pure half of the layout editor: ordering, visibility, removal and the
// payload builder. Keeping these here means the component only wires signals and
// the spec needs no TestBed (the same split the product variant editor uses).

import { supportsCollection } from './home-section-meta';
import type { HomeSection, HomeSectionConfig, HomeSectionInput } from './models/home-section.model';

const CUSTOM_TYPE = 'product-carousel';

/**
 * A local-only id for a carousel that does not exist on the server yet. The
 * prefix is the seam `toSavePayload` uses to send `id: null`; after the save the
 * server's real id replaces it.
 */
let nextTempId = 1;

export function newSectionId(): HomeSection['id'] {
  return `new-${nextTempId++}`;
}

export function isTempId(id: HomeSection['id']): boolean {
  return id.startsWith('new-');
}

/** True for the one type the panel may create and delete. */
export function isCustomSection(section: Pick<HomeSection, 'type'>): boolean {
  return section.type === CUSTOM_TYPE;
}

/** The server's title and subtitle limits: a custom carousel 60, a fixed heading 80. */
export const FIXED_TITLE_MAX = 80;
export const CUSTOM_TITLE_MAX = 60;
export const SUBTITLE_MAX = 200;

export function sectionTitleMax(section: Pick<HomeSection, 'type'>): number {
  return isCustomSection(section) ? CUSTOM_TITLE_MAX : FIXED_TITLE_MAX;
}

/**
 * Sets one row's title, clamped to its own limit. The raw text is kept (not
 * trimmed) so a space between words can be typed; validation and the payload
 * trim. An empty value is `null` for both kinds — a fixed section then means
 * "the partial's default", while a custom carousel is simply invalid until a
 * title is typed, which is what disables save instead of fighting the input.
 */
export function setSectionTitle(
  rows: readonly HomeSection[],
  id: HomeSection['id'],
  title: string,
): readonly HomeSection[] {
  const target = rows.find((row) => row.id === id);

  if (target === undefined) {
    return rows;
  }

  const clamped = title.slice(0, sectionTitleMax(target));
  const next = clamped.trim() === '' ? null : clamped;

  return rows.map((row) => (row.id === id ? { ...row, title: next } : row));
}

/**
 * Sets one row's subtitle, clamped to 200 characters. Empty becomes `null` so
 * a fixed section falls back to the partial's own subtitle; the raw text is
 * kept while typing so spaces between words survive until save.
 */
export function setSectionSubtitle(
  rows: readonly HomeSection[],
  id: HomeSection['id'],
  subtitle: string,
): readonly HomeSection[] {
  const target = rows.find((row) => row.id === id);

  if (target === undefined) {
    return rows;
  }

  const clamped = subtitle.slice(0, SUBTITLE_MAX);
  const next = clamped.trim() === '' ? null : clamped;

  return rows.map((row) => (row.id === id ? { ...row, subtitle: next } : row));
}

/** Replaces one row's config; the caller passes the whole object or null. */
export function setSectionConfig(
  rows: readonly HomeSection[],
  id: HomeSection['id'],
  config: HomeSectionConfig | null,
): readonly HomeSection[] {
  return rows.map((row) => (row.id === id ? { ...row, config } : row));
}

export interface SectionIssue {
  readonly field: 'title' | 'subtitle' | 'config' | 'source' | 'category' | 'brand' | 'count';
  readonly message: string;
}

/**
 * The first reason a row cannot be saved, or `null`. This is the one validator
 * the store uses for `canSave` and the settings panel uses for its messages.
 */
export function sectionIssue(section: HomeSection): SectionIssue | null {
  const title = section.title?.trim() ?? '';
  const subtitle = section.subtitle?.trim() ?? '';

  if (subtitle.length > SUBTITLE_MAX) {
    return {
      field: 'subtitle',
      message: `زیرتیتر حداکثر ${SUBTITLE_MAX} کاراکتر است.`,
    };
  }

  if (isCustomSection(section)) {
    if (title.length === 0) {
      return { field: 'title', message: 'عنوان کاروسل الزامی است.' };
    }

    if (title.length > CUSTOM_TITLE_MAX) {
      return {
        field: 'title',
        message: `عنوان حداکثر ${CUSTOM_TITLE_MAX} کاراکتر است.`,
      };
    }

    const config = section.config;

    if (config === null) {
      return { field: 'config', message: 'تنظیمات کاروسل کامل نیست.' };
    }

    if (config.collectionId) {
      return null;
    }

    if (!['newest', 'popular', 'category', 'brand'].includes(config.source ?? '')) {
      return { field: 'source', message: 'منبع کاروسل را انتخاب کن.' };
    }

    if (config.source === 'category' && !config.categoryId) {
      return { field: 'category', message: 'دستهٔ منبع را انتخاب کن.' };
    }

    if (config.source === 'brand' && !config.brandId) {
      return { field: 'brand', message: 'برند منبع را انتخاب کن.' };
    }

    const count = config.count ?? 0;

    if (!Number.isInteger(count) || count < 4 || count > 12) {
      return { field: 'count', message: 'تعداد باید بین ۴ تا ۱۲ باشد.' };
    }

    return null;
  }

  if (title.length > FIXED_TITLE_MAX) {
    return { field: 'title', message: `عنوان حداکثر ${FIXED_TITLE_MAX} کاراکتر است.` };
  }

  if (section.config !== null && !supportsCollection(section.type)) {
    return { field: 'config', message: 'این سکشن تنظیمات ندارد.' };
  }

  return null;
}

export function isSectionValid(section: HomeSection): boolean {
  return sectionIssue(section) === null;
}

/**
 * Moves one row to a new index and returns a NEW array. Out-of-range indices and
 * a no-op move return the original array, so a stray drop cannot paint a gap.
 */
export function moveSection<T>(rows: readonly T[], from: number, to: number): readonly T[] {
  if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) {
    return rows;
  }

  const next = [...rows];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row);

  return next;
}

/** Sets one row's visibility; the request is sent only by `save()`. */
export function setSectionVisibility(
  rows: readonly HomeSection[],
  id: HomeSection['id'],
  isVisible: boolean,
): readonly HomeSection[] {
  return rows.map((row) => (row.id === id ? { ...row, isVisible } : row));
}

/**
 * Removes a custom carousel from the local list. A fixed section is never
 * removed: hiding is its only off switch, so a stray id cannot blank the home
 * page.
 */
export function removeSection(
  rows: readonly HomeSection[],
  id: HomeSection['id'],
): readonly HomeSection[] {
  const target = rows.find((row) => row.id === id);

  if (target === undefined || !isCustomSection(target)) {
    return rows;
  }

  return rows.filter((row) => row.id !== id);
}

/** The config a save sends: a custom carousel's whole object, or one id. */
function toConfig(row: HomeSection): HomeSectionConfig | null {
  if (isCustomSection(row)) {
    return row.config;
  }

  if (supportsCollection(row.type) && row.config?.collectionId) {
    return { collectionId: row.config.collectionId };
  }

  return null;
}

/**
 * The PUT body. A fixed row keeps its optional title override and, for the four
 * product types, an optional `collectionId`; every other fixed row sends
 * `config: null`. A custom carousel keeps its title and full config.
 */
export function toSavePayload(rows: readonly HomeSection[]): HomeSectionInput[] {
  return rows.map((row) => ({
    id: isTempId(row.id) ? null : row.id,
    type: row.type,
    title: row.title === null ? null : row.title.trim() || null,
    subtitle: row.subtitle === null ? null : row.subtitle.trim() || null,
    isVisible: row.isVisible,
    config: toConfig(row),
  }));
}

/**
 * A stable fingerprint of the editable layout. The array index is included, so
 * a reorder counts as a change even when every row's own fields are untouched.
 */
export function layoutSignature(rows: readonly HomeSection[]): string {
  return JSON.stringify(
    rows.map((row, index) => [
      index,
      row.id,
      row.type,
      row.title ?? '',
      row.subtitle ?? '',
      row.isVisible,
      row.config ?? null,
    ]),
  );
}

/** True when the local copy differs from the last server answer. */
export function isLayoutDirty(
  server: readonly HomeSection[] | null,
  current: readonly HomeSection[],
): boolean {
  return server !== null && layoutSignature(server) !== layoutSignature(current);
}

/** How many sections the next save will hide. */
export function hiddenSectionCount(rows: readonly HomeSection[]): number {
  return rows.filter((row) => !row.isVisible).length;
}
