import type { Meta, StoryObj } from '@storybook/angular';
import { of } from 'rxjs';

import type { Collection } from '../models/collection.model';
import { CollectionLookupService } from '../services/collection-lookup.service';
import { CollectionsService } from '../services/collections.service';

import { CollectionDialog } from './collection-dialog';

const MANUAL: Collection = {
  id: 'c1',
  name: 'پیشنهادهای ویژه',
  slug: 'special-offers',
  type: 'manual',
  conditions: [],
  match: 'all',
  sort: 'manual',
  isActive: true,
  productCount: 2,
  items: [
    { productId: 'p1', name: 'هدفون بی‌سیم', displayOrder: 1 },
    { productId: 'p2', name: 'کیبورد مکانیکی', displayOrder: 2 },
  ],
  createdAt: 1,
  updatedAt: 1,
};

const AUTOMATIC: Collection = {
  ...MANUAL,
  id: 'c2',
  name: 'محبوب‌های ماه',
  slug: 'monthly-popular',
  type: 'automatic',
  sort: 'priceAsc',
  match: 'any',
  conditions: [
    { field: 'brand', operator: 'is', value: 'brand-1' },
    { field: 'price', operator: 'lessThan', value: 5000000 },
  ],
  items: [],
};

class StaticCollections {
  create() {
    return of(MANUAL);
  }

  update() {
    return of(MANUAL);
  }

  setItems() {
    return of(MANUAL);
  }

  preview() {
    return of({
      count: 24,
      products: [
        { id: 'p1', name: 'هدفون بی‌سیم', price: 3200000, status: 'published' },
        { id: 'p2', name: 'کیبورد مکانیکی', price: 4500000, status: 'published' },
        { id: 'p3', name: 'ماوس بی‌سیم', price: 900000, status: 'published' },
        { id: 'p4', name: 'پد ماوس', price: 250000, status: 'published' },
        { id: 'p5', name: 'هاب USB', price: 750000, status: 'published' },
      ],
    });
  }

  productCatalogue() {
    return of([
      { id: 'p1', name: 'هدفون بی‌سیم', price: 3200000, status: 'published' },
      { id: 'p2', name: 'کیبورد مکانیکی', price: 4500000, status: 'published' },
      { id: 'p3', name: 'ماوس بی‌سیم', price: 900000, status: 'published' },
    ]);
  }
}

class StaticLookup {
  categories() {
    return of([{ id: 'cat-1', name: 'لوازم جانبی' }]);
  }

  brands() {
    return of([{ id: 'brand-1', name: 'سونی' }]);
  }
}

const meta: Meta<CollectionDialog> = {
  title: 'Features/Collections/Dialog',
  component: CollectionDialog,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'One form, two modes. A manual collection picks and orders products; an',
          'automatic one builds conditions and previews the answer without writing.',
          '',
          '**The type is locked after creation.** A manual collection has items, an',
          'automatic one has conditions; flipping the type would make one payload',
          'meaningless.',
          '',
          '**A collection has no discount field.** The price cut belongs to phase 4 and',
          'points at a collection; it never changes the collection itself.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<CollectionDialog>;

/** Manual mode with two products already chosen, in order. */
export const Manual: Story = {
  render: () => ({
    props: { collection: MANUAL },
    template: '<app-collection-dialog [collection]="collection" />',
    moduleMetadata: {
      providers: [
        { provide: CollectionsService, useValue: new StaticCollections() },
        { provide: CollectionLookupService, useValue: new StaticLookup() },
      ],
    },
  }),
};

/** Automatic mode with two conditions and the preview panel. */
export const Automatic: Story = {
  render: () => ({
    props: { collection: AUTOMATIC },
    template: '<app-collection-dialog [collection]="collection" />',
    moduleMetadata: {
      providers: [
        { provide: CollectionsService, useValue: new StaticCollections() },
        { provide: CollectionLookupService, useValue: new StaticLookup() },
      ],
    },
  }),
};

/** A fresh manual collection: the picker is empty and the save creates it. */
export const CreateManual: Story = {
  render: () => ({
    props: { collection: null },
    template: '<app-collection-dialog [collection]="collection" />',
    moduleMetadata: {
      providers: [
        { provide: CollectionsService, useValue: new StaticCollections() },
        { provide: CollectionLookupService, useValue: new StaticLookup() },
      ],
    },
  }),
};
