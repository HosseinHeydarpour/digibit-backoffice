import type { Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { HomeSection } from '../models/home-section.model';
import type {
  BrandLookupRow,
  CategoryLookupRow,
  CollectionLookupRow,
} from '../models/section-lookup.model';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionDialog } from './home-section-dialog';

const CATEGORIES: readonly CategoryLookupRow[] = [
  { id: 'cat-1', name: 'لوازم برقی' },
  { id: 'cat-2', name: 'صوتی', parentId: 'cat-1' },
  { id: 'cat-3', name: 'هدفون', parentId: 'cat-2' },
];

const BRANDS: readonly BrandLookupRow[] = [
  { id: 'brand-1', name: 'سونی' },
  { id: 'brand-2', name: 'اپل' },
];

const EDIT_CATEGORY: HomeSection = {
  id: 'c1',
  type: 'product-carousel',
  title: 'پیشنهادهای ویژه',
  subtitle: null,
  isVisible: true,
  order: 4,
  config: { source: 'category', categoryId: 'cat-2', count: 8 },
};

const EDIT_BRAND: HomeSection = {
  id: 'c2',
  type: 'product-carousel',
  title: 'محصولات سونی',
  subtitle: null,
  isVisible: true,
  order: 5,
  config: { source: 'brand', brandId: 'brand-1', count: 6 },
};

class StaticLookup {
  categories(): Observable<CategoryLookupRow[]> {
    return of([...CATEGORIES]);
  }

  brands(): Observable<BrandLookupRow[]> {
    return of([...BRANDS]);
  }

  activeCollections(): Observable<readonly CollectionLookupRow[]> {
    return of([
      { id: 'col-1', name: 'پیشنهادهای ویژه', type: 'manual' },
      { id: 'col-2', name: 'محبوب‌های ماه', type: 'automatic' },
    ]);
  }
}

class FailingLookup {
  categories(): Observable<CategoryLookupRow[]> {
    return throwError(() => new Error('categories failed'));
  }

  brands(): Observable<BrandLookupRow[]> {
    return throwError(() => new Error('brands failed'));
  }

  activeCollections(): Observable<readonly CollectionLookupRow[]> {
    return throwError(() => new Error('collections failed'));
  }
}

class LoadingLookup {
  categories(): Observable<CategoryLookupRow[]> {
    return NEVER;
  }

  brands(): Observable<BrandLookupRow[]> {
    return NEVER;
  }

  activeCollections(): Observable<readonly CollectionLookupRow[]> {
    return NEVER;
  }
}

const meta: Meta<HomeSectionDialog> = {
  title: 'Features/Banners/Dialog',
  component: HomeSectionDialog,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The carousel form (BO-L35): a title, a source (newest, popular, category or',
          'brand), the dependent category/brand select, and the product count.',
          '',
          '**The dialog saves nothing.** `saved` hands a local `HomeSection` with a',
          "`new-…` id to the list; the list's save bar is the one PUT.",
          '',
          '**The category and brand selects are source-dependent.** Switching the source',
          'clears the other id and moves the `required` validator to the visible field.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<HomeSectionDialog>;

/** A new carousel, newest products, eight cards. */
export const Create: Story = {
  render: () => ({
    template: '<div class="max-w-xl"><app-home-section-dialog /></div>',
    moduleMetadata: {
      providers: [{ provide: SectionLookupService, useValue: new StaticLookup() }],
    },
  }),
};

/** Editing a category carousel: the category select is filled and required. */
export const EditCategory: Story = {
  args: { section: EDIT_CATEGORY },
  render: (args) => ({
    props: args,
    template: '<div class="max-w-xl"><app-home-section-dialog [section]="section" /></div>',
    moduleMetadata: {
      providers: [{ provide: SectionLookupService, useValue: new StaticLookup() }],
    },
  }),
};

/** Editing a brand carousel: the brand select replaces the category select. */
export const EditBrand: Story = {
  args: { section: EDIT_BRAND },
  render: (args) => ({
    props: args,
    template: '<div class="max-w-xl"><app-home-section-dialog [section]="section" /></div>',
    moduleMetadata: {
      providers: [{ provide: SectionLookupService, useValue: new StaticLookup() }],
    },
  }),
};

/** Both lookups rejected; the form shows a retry under the active select. */
export const LookupFailed: Story = {
  args: { section: EDIT_CATEGORY },
  render: (args) => ({
    props: args,
    template: '<div class="max-w-xl"><app-home-section-dialog [section]="section" /></div>',
    moduleMetadata: {
      providers: [{ provide: SectionLookupService, useValue: new FailingLookup() }],
    },
  }),
};

/** Slow lookups: the active select keeps its spinner and the form stays usable. */
export const LookupLoading: Story = {
  args: { section: EDIT_CATEGORY },
  render: (args) => ({
    props: args,
    template: '<div class="max-w-xl"><app-home-section-dialog [section]="section" /></div>',
    moduleMetadata: {
      providers: [{ provide: SectionLookupService, useValue: new LoadingLookup() }],
    },
  }),
};
