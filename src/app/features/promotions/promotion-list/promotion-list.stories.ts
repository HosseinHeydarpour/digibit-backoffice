import { signal } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { PromotionListItem } from '../models/promotion.model';
import { PromotionsService } from '../services/promotions.service';

import { PromotionList } from './promotion-list';

const ROWS: readonly PromotionListItem[] = [
  {
    id: 'p1',
    name: 'جشنوارهٔ بهاره',
    kind: 'percentage',
    value: 15,
    appliesTo: 'all',
    startsAt: null,
    endsAt: null,
    isActive: true,
    collectionCount: 0,
    updatedAt: 1,
  },
  {
    id: 'p2',
    name: 'تخفیف لوازم جانبی',
    kind: 'fixed',
    value: 250000,
    appliesTo: 'collections',
    startsAt: null,
    endsAt: Date.now() - 1000,
    isActive: true,
    collectionCount: 2,
    updatedAt: 2,
    overlapCount: 2,
  },
  {
    id: 'p3',
    name: 'پیشنهاد پاییزه',
    kind: 'percentage',
    value: 10,
    appliesTo: 'collections',
    startsAt: Date.now() + 86_400_000,
    endsAt: null,
    isActive: true,
    collectionCount: 1,
    updatedAt: 3,
  },
  {
    id: 'p4',
    name: 'آرشیو زمستانه',
    kind: 'fixed',
    value: 100000,
    appliesTo: 'all',
    startsAt: null,
    endsAt: null,
    isActive: false,
    collectionCount: 0,
    updatedAt: 4,
  },
];

const OVERLAP = {
  count: 2,
  products: [
    { id: 'pr1', name: 'هدفون بی‌سیم', promotions: [{ id: 'p1', name: 'بهاره' }] },
    { id: 'pr2', name: 'کیبورد مکانیکی', promotions: [{ id: 'p1', name: 'بهاره' }] },
  ],
};

class StaticPromotions {
  list() {
    return of({ items: ROWS, total: ROWS.length, page: 1, pageSize: 10 });
  }

  get() {
    return of(null);
  }

  remove() {
    return of(void 0);
  }

  overlaps() {
    return of(OVERLAP);
  }

  activeCollections() {
    return of([]);
  }
}

class FailingPromotions extends StaticPromotions {
  override list(): Observable<never> {
    return throwError(() => new Error('offline'));
  }
}

class HangPromotions extends StaticPromotions {
  override list(): Observable<never> {
    return NEVER;
  }
}

const PROVIDERS = [
  { provide: ToastService, useValue: { success: () => undefined, warning: () => undefined } },
  { provide: ConfirmService, useValue: { confirm: async () => false } },
  { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
];

const meta: Meta<PromotionList> = {
  title: 'Features/Promotions/List',
  component: PromotionList,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Automatic discounts: kind, amount, scope, window and the derived status.',
          '',
          '**A promotion is separate from a collection and from a coupon.** It never edits',
          'a collection, and the best single discount wins in the cart — nothing stacks.',
          '',
          'The amber banner lists products covered by more than one active promotion. It',
          'is informational and never blocks a save.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<PromotionList>;

/** Four promotions: active, expired, upcoming and off. */
export const Default: Story = {
  render: () => ({
    template: '<app-promotion-list />',
    moduleMetadata: {
      providers: [...PROVIDERS, { provide: PromotionsService, useValue: new StaticPromotions() }],
    },
  }),
};

/** The first paint: table skeletons. */
export const Loading: Story = {
  render: () => ({
    template: '<app-promotion-list />',
    moduleMetadata: {
      providers: [...PROVIDERS, { provide: PromotionsService, useValue: new HangPromotions() }],
    },
  }),
};

/** The fetch rejected; the retry block keeps the page usable. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-promotion-list />',
    moduleMetadata: {
      providers: [...PROVIDERS, { provide: PromotionsService, useValue: new FailingPromotions() }],
    },
  }),
};

/** No promotion yet: the empty state offers the create dialog. */
export const Empty: Story = {
  render: () => ({
    template: '<app-promotion-list />',
    moduleMetadata: {
      providers: [
        ...PROVIDERS,
        {
          provide: PromotionsService,
          useValue: {
            ...new StaticPromotions(),
            list: () => of({ items: [], total: 0, page: 1, pageSize: 10 }),
            overlaps: () => of({ count: 0, products: [] }),
          },
        },
      ],
    },
  }),
};
