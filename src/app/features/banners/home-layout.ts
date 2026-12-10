// src/app/features/banners/home-layout.ts
//
// The pure half of the layout editor: ordering, visibility, removal and the
// payload builder. Keeping these here means the component only wires signals and
// the spec needs no TestBed (the same split the product variant editor uses).

import type { HomeSection, HomeSectionInput } from './models/home-section.model';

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
 * The PUT body. Fixed rows must send `title`/`config` as null — the server
 * rejects a value on them — while a custom carousel keeps its title and config.
 */
export function toSavePayload(rows: readonly HomeSection[]): HomeSectionInput[] {
  return rows.map((row) => ({
    id: isTempId(row.id) ? null : row.id,
    type: row.type,
    title: isCustomSection(row) ? row.title : null,
    isVisible: row.isVisible,
    config: isCustomSection(row) ? row.config : null,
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
