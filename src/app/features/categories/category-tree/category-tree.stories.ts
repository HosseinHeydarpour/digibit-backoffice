import { signal } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import type { Observable } from 'rxjs';
import { of, throwError } from 'rxjs';

import type { CategoryNode, CategoryStatus } from '../models/category.model';
import { CategoriesService } from '../services/categories.service';

import { CategoryTree } from './category-tree';

/** A three-level tree with every state the row can show: counts, active, inactive. */
const TREE: readonly CategoryNode[] = [
  {
    id: 'c-1',
    parentId: null,
    description: 'دفتر، کاغذ و لوازم نوشتن',
    name: 'لوازم تحریر',
    slug: 'stationery',
    icon: 'pi pi-pen-to-square',
    image: '/assets/images/category/digitall.png',
    order: 1,
    isActive: true,
    productCount: 12,
    seoTitle: 'لوازم تحریر | دیجی‌بیت',
    children: [
      {
        id: 'c-1-1',
        parentId: 'c-1',
        description: '',
        name: 'دفتر و کاغذ',
        slug: 'paper',
        icon: 'pi pi-book',
        image: '/assets/images/category/digitall.png',
        order: 1,
        isActive: true,
        productCount: 7,
        children: [
          {
            id: 'c-1-1-1',
            parentId: 'c-1-1',
            description: '',
            name: 'دفتر یادداشت',
            slug: 'notebooks',
            icon: 'pi pi-book',
            image: '/assets/images/category/digitall.png',
            order: 1,
            isActive: true,
            productCount: 4,
            // U-09: an empty SEO title still counts as a gap, so this row shows
            // both chips.
            seoTitle: '',
            children: [],
          },
        ],
      },
      {
        id: 'c-1-2',
        parentId: 'c-1',
        description: '',
        name: 'خودکار و روان‌نویس',
        slug: 'pens',
        icon: 'pi pi-pencil',
        image: '/assets/images/category/digitall.png',
        order: 2,
        isActive: false,
        productCount: 0,
        children: [],
      },
    ],
  },
  {
    id: 'c-2',
    parentId: null,
    description: '',
    name: 'لوازم جانبی موبایل',
    slug: 'mobile-accessories',
    icon: 'pi pi-mobile',
    image: '/assets/images/category/digitall.png',
    order: 2,
    isActive: true,
    productCount: 3,
    children: [
      {
        id: 'c-2-1',
        parentId: 'c-2',
        description: '',
        name: 'گوشی موبایل',
        slug: 'phones',
        icon: 'pi pi-mobile',
        image: '/assets/images/category/digitall.png',
        order: 1,
        isActive: true,
        productCount: 3,
        children: [],
      },
    ],
  },
  {
    id: 'c-3',
    parentId: null,
    description: '',
    name: 'بدون دسته‌بندی',
    slug: 'uncategorized',
    icon: 'pi pi-inbox',
    image: '/assets/images/category/digitall.png',
    order: 3,
    isActive: true,
    productCount: 2,
    // The fallback bucket: it keeps its row but has no status toggle (BO-G07).
    isDefault: true,
    children: [],
  },
];

class StaticCategoriesService implements Pick<CategoriesService, 'tree' | 'setActive'> {
  tree(): Observable<readonly CategoryNode[]> {
    return of(TREE);
  }

  setActive(id: string, isActive: boolean): Observable<CategoryStatus> {
    return of({ id, isActive });
  }
}

class FailingCategoriesService implements Pick<CategoriesService, 'tree'> {
  tree(): Observable<readonly CategoryNode[]> {
    return throwError(() => new Error('offline'));
  }
}

const meta: Meta<CategoryTree> = {
  title: 'Features/Categories',
  component: CategoryTree,
  decorators: [
    applicationConfig({
      providers: [
        { provide: CategoriesService, useValue: new StaticCategoriesService() },
        { provide: PERMISSIONS, useValue: signal<readonly string[]>(['products.view']) },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'The category tree (BO-G01): nested data from `GET /categories?tree=true`, rendered as',
          'plain lists, with the name, product count and active/inactive pill on every row.',
          '',
          '**Filtering is local and keeps the hierarchy.** A matching leaf keeps its parent, so the',
          'tree never shows an orphan at the root; a matching parent keeps all of its children.',
          '',
          '**Rows are draggable (BO-G03) with Angular CDK.** Grab the grip and move the row: dropping',
          "it inside a root's list nests it, dropping it between roots makes it a root. A fourth level",
          'is refused, Escape cancels, and every drop renumbers both levels so positions stay 1..N.',
          '',
          '**The status switch is optimistic (BO-G07).** The row flips before the answer and reloads if',
          'the API refuses; the interceptor owns the error toast, while success gets one from the page.',
          'Offline, the switch is reset with `writeValue` and a warning is shown. Row actions (switch,',
          'pencil, trash, mobile menu) render only with `products.view`. The default bucket',
          '(«بدون دسته‌بندی») has no switch, because deactivating it would remove the fallback from the',
          'product form.',
          '',
          '**Two content warnings come from the row itself (U-09).** «بدون متن» when `description` is',
          'empty and «سئو ناقص» when `seoTitle` is empty; each is a word plus an icon, so colour is not',
          'the only signal. Both hide below `sm`, like the product count, so the name keeps its width on',
          'a phone. A payload without `seoTitle` (an older API) shows no SEO chip: an omitted field is',
          'unknown, not empty.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<CategoryTree>;

/** The default three-level tree. */
export const Default: Story = {};

/**
 * The fetch failed; the shared error block offers «تلاش دوباره».
 */
export const LoadFailed: Story = {
  decorators: [
    applicationConfig({
      providers: [{ provide: CategoriesService, useValue: new FailingCategoriesService() }],
    }),
  ],
};
