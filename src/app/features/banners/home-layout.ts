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

/** The server's title limits: a custom carousel 60, a fixed heading 80. */
export const FIXED_TITLE_MAX = 80;
export const CUSTOM_TITLE_MAX = 60;

export function sectionTitleMax(section: Pick<HomeSection, 'type'>): number {
  return isCustomSection(section) ? CUSTOM_TITLE_MAX : FIXED_TITLE_MAX;
}

/**
 * Sets one row's title, trimmed and clamped to its own limit.
 *
 * An empty title is a real value for a fixed section — it means "use the
 * partial's default heading" — but a custom carousel must keep 1..60, so an
 * empty answer returns the array unchanged and the caller restores the input.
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

  const trimmed = title.trim().slice(0, sectionTitleMax(target));

  if (trimmed === '' && isCustomSection(target)) {
    return rows;
  }

  return rows.map((row) =>
    row.id === id ? { ...row, title: trimmed === '' ? null : trimmed } : row,
  );
}

/**
 * A copy of a carousel with a fresh local id and a title that still fits the
 * server's 60-character limit. The config is copied, not shared, so editing the
 * copy cannot rewrite the original.
 */
export function duplicateSection(section: HomeSection, order: number): HomeSection {
  const suffix = ' (کپی)';
  const base = section.title?.trim() || 'کاروسل';
  const title = base.slice(0, 60 - suffix.length) + suffix;

  return {
    ...section,
    id: newSectionId(),
    title,
    order,
    config: section.config === null ? null : { ...section.config },
  };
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

/**
 * Points a fixed product section at one collection, or clears it back to the
 * partial's own source with `null` (BO-FX-01). Only the four product types are
 * accepted; a banner slot has no product source to replace.
 */
export function setFixedCollection(
  rows: readonly HomeSection[],
  id: HomeSection['id'],
  collectionId: HomeSection['id'] | null,
): readonly HomeSection[] {
  const target = rows.find((row) => row.id === id);

  if (target === undefined || isCustomSection(target) || !supportsCollection(target.type)) {
    return rows;
  }

  const config: HomeSectionConfig | null = collectionId === null ? null : { collectionId };

  return rows.map((row) => (row.id === id ? { ...row, config } : row));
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
