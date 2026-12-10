import { signal } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { CollectionListItem } from '../models/collection.model';
import { CollectionLookupService } from '../services/collection-lookup.service';
import { CollectionsService } from '../services/collections.service';

import { CollectionList } from './collection-list';

const ROWS: readonly CollectionListItem[] = [
  {
    id: 'c1',
    name: 'پیشنهادهای ویژه',
    slug: 'special-offers',
    type: 'manual',
    match: 'all',
    sort: 'manual',
    isActive: true,
    productCount: 6,
    updatedAt: 1,
  },
  {
    id: 'c2',
    name: 'محبوب‌های ماه',
    slug: 'monthly-popular',
    type: 'automatic',
    match: 'any',
    sort: 'priceAsc',
    isActive: true,
    productCount: 24,
    updatedAt: 2,
  },
  {
    id: 'c3',
    name: 'آرشیو زمستانه',
    slug: 'winter-archive',
    type: 'manual',
    match: 'all',
    sort: 'manual',
    isActive: false,
    productCount: 0,
    updatedAt: 3,
  },
];

class StaticCollections {
  list() {
    return of({ items: ROWS, total: ROWS.length, page: 1, pageSize: 10 });
  }

  get() {
    return of(null);
  }

  remove() {
    return of(void 0);
  }

  productCatalogue() {
    return of([]);
  }

  preview() {
    return of({ count: 0, products: [] });
  }
}

class FailingCollections extends StaticCollections {
  override list(): Observable<never> {
    return throwError(() => new Error('offline'));
  }
}

class HangCollections extends StaticCollections {
  override list(): Observable<never> {
    return NEVER;
  }
}

const PROVIDERS = [
  { provide: ToastService, useValue: { success: () => undefined } },
  { provide: ConfirmService, useValue: { confirm: async () => false } },
  { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
  {
    provide: CollectionLookupService,
    useValue: { categories: () => of([]), brands: () => of([]) },
  },
];

const meta: Meta<CollectionList> = {
  title: 'Features/Collections/List',
  component: CollectionList,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The collection list: name, manual/automatic type, product count and status.',
          '',
          '**A collection is membership, not a discount.** A manual one owns an ordered',
          'product list; an automatic one resolves its conditions on every read.',
          '',
          'The create/edit dialog carries the product picker and the condition builder.',
          'Writes need `content.manage`; without it the table is read-only.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<CollectionList>;

/** Three collections: two manual, one automatic, one inactive. */
export const Default: Story = {
  render: () => ({
    template: '<app-collection-list />',
    moduleMetadata: {
      providers: [...PROVIDERS, { provide: CollectionsService, useValue: new StaticCollections() }],
    },
  }),
};

/** The first paint: table skeletons, no layout jump. */
export const Loading: Story = {
  render: () => ({
    template: '<app-collection-list />',
    moduleMetadata: {
      providers: [...PROVIDERS, { provide: CollectionsService, useValue: new HangCollections() }],
    },
  }),
};

/** The fetch rejected; the retry block keeps the page usable. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-collection-list />',
    moduleMetadata: {
      providers: [
        ...PROVIDERS,
        { provide: CollectionsService, useValue: new FailingCollections() },
      ],
    },
  }),
};

/** No collection yet: the empty state offers the create dialog. */
export const Empty: Story = {
  render: () => ({
    template: '<app-collection-list />',
    moduleMetadata: {
      providers: [
        ...PROVIDERS,
        {
          provide: CollectionsService,
          useValue: {
            ...new StaticCollections(),
            list: () => of({ items: [], total: 0, page: 1, pageSize: 10 }),
          },
        },
      ],
    },
  }),
};
