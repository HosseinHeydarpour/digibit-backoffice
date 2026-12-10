import type { Meta, StoryObj } from '@storybook/angular';
import { of } from 'rxjs';

import type { Promotion } from '../models/promotion.model';
import { PromotionsService } from '../services/promotions.service';

import { PromotionForm } from './promotion-form';

const ALL: Promotion = {
  id: 'p1',
  name: 'جشنوارهٔ بهاره',
  kind: 'percentage',
  value: 15,
  appliesTo: 'all',
  startsAt: null,
  endsAt: null,
  isActive: true,
  collectionIds: [],
  createdAt: 1,
  updatedAt: 1,
};

const COLLECTIONS: Promotion = {
  ...ALL,
  id: 'p2',
  name: 'تخفیف لوازم جانبی',
  kind: 'fixed',
  value: 250000,
  appliesTo: 'collections',
  collectionIds: ['c1', 'c2'],
  startsAt: new Date(2026, 4, 1).getTime(),
  endsAt: new Date(2026, 4, 31).getTime(),
};

class StaticPromotions {
  create() {
    return of(ALL);
  }

  update() {
    return of(ALL);
  }

  activeCollections() {
    return of([
      { id: 'c1', name: 'پیشنهادهای ویژه', type: 'manual' },
      { id: 'c2', name: 'محبوب‌های ماه', type: 'automatic' },
    ]);
  }
}

const PROVIDERS = [{ provide: PromotionsService, useValue: new StaticPromotions() }];

const meta: Meta<PromotionForm> = {
  title: 'Features/Promotions/Form',
  component: PromotionForm,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'One form, two scopes. «همهٔ محصولات» needs no picker; «کالکشن‌ها» requires',
          'at least one active collection.',
          '',
          '**Percentage is 1..100, fixed is any positive amount.** The date controls hold',
          'Gregorian days and the payload sends start-of-day / end-of-day, so the last day',
          'is included.',
          '',
          'An overlap warning is information, not a validation error: the save still',
          'happens and the server applies the single best discount.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<PromotionForm>;

/** Percentage scope over every product, with an open-ended window. */
export const Percentage: Story = {
  render: () => ({
    props: { promotion: ALL },
    template: '<app-promotion-form [promotion]="promotion" />',
    moduleMetadata: { providers: PROVIDERS },
  }),
};

/** Fixed amount over two collections, with a Jalali date window. */
export const Collections: Story = {
  render: () => ({
    props: { promotion: COLLECTIONS },
    template: '<app-promotion-form [promotion]="promotion" />',
    moduleMetadata: { providers: PROVIDERS },
  }),
};

/** A fresh percentage promotion: the delete-free create path. */
export const Create: Story = {
  render: () => ({
    props: { promotion: null },
    template: '<app-promotion-form [promotion]="promotion" />',
    moduleMetadata: { providers: PROVIDERS },
  }),
};
