// src/app/features/categories/category-hierarchy.ts
//
// The pure rules of the three-level category tree. They live outside the page
// and the form so the depth limit, the path labels and the drag predicate can be
// tested without a TestBed — and so the UI and the API speak the same rule.

import type { CategoryNode } from './models/category.model';

/** The contract the API enforces: root + child + grandchild. */
export const MAX_CATEGORY_DEPTH = 3;

export interface CategoryPathEntry {
  readonly node: CategoryNode;
  readonly depth: number;
  readonly path: string;
}

export interface CategoryParentOption {
  readonly label: string;
  readonly value: string;
  readonly depth: number;
}

/** Depth-first flatten, with 1-based depth and a readable path for labels. */
export function flattenTree(
  nodes: readonly CategoryNode[],
  depth = 1,
  prefix = '',
): CategoryPathEntry[] {
  return nodes.flatMap((node) => {
    const path = prefix === '' ? node.name : `${prefix} / ${node.name}`;

    return [{ node, depth, path }, ...flattenTree(node.children, depth + 1, path)];
  });
}

export function findNode(nodes: readonly CategoryNode[], id: string): CategoryNode | null {
  for (const node of nodes) {
    if (String(node.id) === id) {
      return node;
    }

    const child = findNode(node.children, id);

    if (child !== null) {
      return child;
    }
  }

  return null;
}

export function findParent(nodes: readonly CategoryNode[], id: string): CategoryNode | null {
  for (const node of nodes) {
    if (node.children.some((child) => String(child.id) === id)) {
      return node;
    }

    const parent = findParent(node.children, id);

    if (parent !== null) {
      return parent;
    }
  }

  return null;
}

/** The siblings of one node id, or the roots for a root. */
export function findSiblings(
  nodes: readonly CategoryNode[],
  parentId: string | null,
): readonly CategoryNode[] {
  if (parentId === null) {
    return nodes;
  }

  return findNode(nodes, parentId)?.children ?? [];
}

/** How many levels this node and its descendants span; a leaf is 1. */
export function subtreeHeight(node: CategoryNode): number {
  return 1 + Math.max(0, ...node.children.map(subtreeHeight));
}

export function depthOf(nodes: readonly CategoryNode[], id: string): number {
  const entry = flattenTree(nodes).find((item) => String(item.node.id) === id);

  return entry?.depth ?? 0;
}

/** The edited node and everything under it cannot become its own parent. */
export function descendantIds(node: CategoryNode): string[] {
  return [String(node.id), ...node.children.flatMap((child) => descendantIds(child))];
}

/**
 * The parents the form may offer. A node with children can move up or sideways
 * when the moved subtree still fits under the new parent, but it can never be
 * offered a slot that would create a fourth level.
 */
export function allowedParents(
  nodes: readonly CategoryNode[],
  editing: CategoryNode | null,
): CategoryParentOption[] {
  const blocked = editing === null ? new Set<string>() : new Set(descendantIds(editing));
  const height = editing === null ? 1 : subtreeHeight(editing);

  return flattenTree(nodes)
    .filter((entry) => entry.depth < MAX_CATEGORY_DEPTH)
    .filter((entry) => entry.node.isDefault !== true)
    .filter((entry) => !blocked.has(String(entry.node.id)))
    .filter((entry) => entry.depth + height <= MAX_CATEGORY_DEPTH)
    .map((entry) => ({
      label: entry.path,
      value: String(entry.node.id),
      depth: entry.depth,
    }));
}

/**
 * The drag predicate. `parentId === null` means the roots list: the moved node
 * lands at level 1. A child list under a root puts it at level 2, and a list
 * under a depth-2 node puts it at level 3.
 */
export function canDropUnder(
  nodes: readonly CategoryNode[],
  parentId: string | null,
  dragged: CategoryNode,
): boolean {
  const targetDepth = parentId === null ? 0 : depthOf(nodes, parentId);

  if (parentId !== null && targetDepth === 0) {
    return false;
  }

  return targetDepth + subtreeHeight(dragged) <= MAX_CATEGORY_DEPTH;
}
