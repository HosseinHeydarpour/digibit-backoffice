import type { CategoryNode } from './models/category.model';

import {
  allowedParents,
  canDropUnder,
  findNode,
  findParent,
  findSiblings,
  flattenTree,
  subtreeHeight,
} from './category-hierarchy';

const leaf = (id: string, parentId: string | null, name = id): CategoryNode => ({
  id,
  parentId,
  name,
  slug: id,
  icon: null,
  image: '/assets/images/category/digitall.png',
  order: 1,
  isActive: true,
  description: '',
  productCount: 0,
  children: [],
});

const TREE: readonly CategoryNode[] = [
  {
    ...leaf('root', null, 'ریشه'),
    children: [
      {
        ...leaf('child', 'root', 'فرزند'),
        children: [leaf('grandchild', 'child', 'نوه')],
      },
    ],
  },
  {
    ...leaf('other', null, 'ریشه دیگر'),
    children: [leaf('other-child', 'other', 'فرزند دیگر')],
  },
];

describe('category-hierarchy', () => {
  it('flattens the tree with depth and a readable path', () => {
    expect(flattenTree(TREE).map((entry) => [entry.node.id, entry.depth, entry.path])).toEqual([
      ['root', 1, 'ریشه'],
      ['child', 2, 'ریشه / فرزند'],
      ['grandchild', 3, 'ریشه / فرزند / نوه'],
      ['other', 1, 'ریشه دیگر'],
      ['other-child', 2, 'ریشه دیگر / فرزند دیگر'],
    ]);
  });

  it('finds a node and its parent at any depth', () => {
    expect(findNode(TREE, 'grandchild')?.name).toBe('نوه');
    expect(findParent(TREE, 'grandchild')?.name).toBe('فرزند');
    expect(findParent(TREE, 'root')).toBeNull();
  });

  it('reads siblings of a grandchild from its depth-2 parent', () => {
    expect(findSiblings(TREE, 'child').map((node) => node.id)).toEqual(['grandchild']);
    expect(findSiblings(TREE, null).map((node) => node.id)).toEqual(['root', 'other']);
  });

  it('measures the subtree height', () => {
    expect(subtreeHeight(findNode(TREE, 'grandchild')!)).toBe(1);
    expect(subtreeHeight(findNode(TREE, 'child')!)).toBe(2);
    expect(subtreeHeight(findNode(TREE, 'root')!)).toBe(3);
  });

  it('offers roots and depth-2 parents, but never a depth-3 parent', () => {
    const options = allowedParents(TREE, null);

    expect(options.map((option) => option.value)).toEqual([
      'root',
      'child',
      'other',
      'other-child',
    ]);
    expect(options.find((option) => option.value === 'child')?.label).toBe('ریشه / فرزند');
  });

  it('does not offer any parent to a branch that is already three levels deep', () => {
    // The form still offers its own «بدون والد» option, which keeps the branch as
    // a root; every real parent would create a fourth level.
    expect(allowedParents(TREE, findNode(TREE, 'root'))).toEqual([]);
  });

  it('does not offer a depth-2 parent to a branch that would become four levels', () => {
    const options = allowedParents(TREE, findNode(TREE, 'child'));

    expect(options.map((option) => option.value)).toEqual(['root', 'other']);
  });

  it('accepts a drop only when the moved subtree fits under the target parent', () => {
    const leafNode = findNode(TREE, 'grandchild')!;
    const branch = findNode(TREE, 'child')!;
    const root = findNode(TREE, 'root')!;

    expect(canDropUnder(TREE, null, root)).toBe(true);
    expect(canDropUnder(TREE, 'other', leafNode)).toBe(true);
    expect(canDropUnder(TREE, 'child', branch)).toBe(false);
    expect(canDropUnder(TREE, 'child', root)).toBe(false);
  });
});
