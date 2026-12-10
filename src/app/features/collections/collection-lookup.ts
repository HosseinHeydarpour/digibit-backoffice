// src/app/features/collections/collection-lookup.ts
//
// The pure half of the condition pickers: drop retired rows, build a category's
// full path and sort the result the way a Persian reader scans it. The banners
// feature has its own copy on purpose — a feature may not import another one.

import type { EntityId, SelectOption } from '@shared/models';

export interface CollectionCategoryRow {
  readonly id: EntityId;
  readonly name: string;
  readonly parentId?: EntityId | null;
  readonly isActive?: boolean;
  readonly isDefault?: boolean;
}

export interface CollectionBrandRow {
  readonly id: EntityId;
  readonly name: string;
  readonly isActive?: boolean;
}

const MAX_DEPTH = 20;

function categoryPath(
  row: CollectionCategoryRow,
  byId: ReadonlyMap<EntityId, CollectionCategoryRow>,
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

/** Active, non-default categories with their full path. */
export function buildCollectionCategoryOptions(
  rows: readonly CollectionCategoryRow[],
): SelectOption<EntityId>[] {
  const active = rows.filter((row) => row.isActive !== false && row.isDefault !== true);
  const byId = new Map(rows.map((row) => [row.id, row]));

  return active
    .map((row) => ({ label: categoryPath(row, byId), value: row.id }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
}

/** Active brands by name. */
export function buildCollectionBrandOptions(
  rows: readonly CollectionBrandRow[],
): SelectOption<EntityId>[] {
  return rows
    .filter((row) => row.isActive !== false)
    .map((row) => ({ label: row.name, value: row.id }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
}
