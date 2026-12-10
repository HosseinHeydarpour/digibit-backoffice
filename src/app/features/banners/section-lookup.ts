// src/app/features/banners/section-lookup.ts
//
// The pure half of the carousel lookups: filter retired rows, give a category
// its full path, and sort the result the way a Persian reader scans it. The
// dialog never builds a label; it only renders these options.

import type { EntityId, SelectOption } from '@shared/models';

import type { BrandLookupRow, CategoryLookupRow } from './models/section-lookup.model';

/** A parent chain longer than this is corrupt; stop instead of looping. */
const MAX_DEPTH = 20;

function categoryPath(
  row: CategoryLookupRow,
  byId: ReadonlyMap<EntityId, CategoryLookupRow>,
): string {
  const names = [row.name];
  const seen = new Set<EntityId>([row.id]);
  let parentId = row.parentId ?? null;
  let depth = 0;

  while (parentId !== null && depth < MAX_DEPTH && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = byId.get(parentId);

    if (parent === undefined) {
      break;
    }

    names.unshift(parent.name);
    parentId = parent.parentId ?? null;
    depth++;
  }

  return names.join(' / ');
}

/**
 * Active, non-default categories with their full path, e.g.
 * «لوازم برقی / صوتی». A missing parent is not an error: the row keeps its own
 * name rather than rendering `undefined / name`.
 */
export function buildCategoryOptions(rows: readonly CategoryLookupRow[]): SelectOption<EntityId>[] {
  const active = rows.filter((row) => row.isActive !== false && row.isDefault !== true);
  const byId = new Map(rows.map((row) => [row.id, row]));

  return active
    .map((row) => ({ label: categoryPath(row, byId), value: row.id }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
}

/** Active brands by name. */
export function buildBrandOptions(rows: readonly BrandLookupRow[]): SelectOption<EntityId>[] {
  return rows
    .filter((row) => row.isActive !== false)
    .map((row) => ({ label: row.name, value: row.id }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
}
