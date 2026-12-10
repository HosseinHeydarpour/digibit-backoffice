import { AfterViewInit, Component, signal, viewChild } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { HomeLayout, HomeSection } from '../models/home-section.model';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionList } from './home-section-list';

const SECTIONS: readonly HomeSection[] = [
  { id: '1', type: 'slider', title: null, isVisible: true, order: 1, config: null },
  { id: '2', type: 'features', title: null, isVisible: true, order: 2, config: null },
  { id: '3', type: 'amazing', title: null, isVisible: true, order: 3, config: null },
  { id: '4', type: 'categories', title: null, isVisible: true, order: 4, config: null },
  { id: '5', type: 'incredible', title: null, isVisible: false, order: 5, config: null },
  { id: '6', type: 'promos', title: null, isVisible: true, order: 6, config: null },
  { id: '7', type: 'newest', title: null, isVisible: true, order: 7, config: null },
  { id: '8', type: 'product-list', title: null, isVisible: true, order: 8, config: null },
  { id: '9', type: 'popular', title: null, isVisible: true, order: 9, config: null },
  { id: '10', type: 'brands', title: null, isVisible: true, order: 10, config: null },
  { id: '11', type: 'blog', title: null, isVisible: true, order: 11, config: null },
  {
    id: '12',
    type: 'product-carousel',
    title: 'پیشنهادهای ویژه',
    isVisible: true,
    order: 12,
    config: { source: 'category', categoryId: 'category-1', count: 8 },
  },
];

const LAYOUT: HomeLayout = { sections: SECTIONS };

const TITLED: readonly HomeSection[] = SECTIONS.map((row) =>
  row.type === 'slider'
    ? { ...row, title: 'فروش بهاره' }
    : row.type === 'blog'
      ? { ...row, title: 'تازه‌های وبلاگ' }
      : row,
);

class StaticLayoutService implements Pick<HomeLayoutService, 'get' | 'save' | 'reset'> {
  get(): Observable<HomeLayout> {
    return of(LAYOUT);
  }

  save(): Observable<HomeLayout> {
    return of(LAYOUT);
  }

  reset(): Observable<HomeLayout> {
    return of(LAYOUT);
  }
}

class FlakyLayoutService implements Pick<HomeLayoutService, 'get' | 'save' | 'reset'> {
  private failed = false;

  get(): Observable<HomeLayout> {
    if (this.failed) {
      return of(LAYOUT);
    }

    this.failed = true;

    return throwError(() => new Error('offline'));
  }

  save(): Observable<HomeLayout> {
    return of(LAYOUT);
  }

  reset(): Observable<HomeLayout> {
    return of(LAYOUT);
  }
}

/** A host that flips one toggle after the first render, so the dirty bar shows. */
@Component({
  selector: 'app-dirty-sections-host',
  imports: [HomeSectionList],
  template: '<app-home-section-list />',
})
class DirtySectionsHost implements AfterViewInit {
  readonly list = viewChild(HomeSectionList);

  ngAfterViewInit(): void {
    const first = this.list()?.sections()[0];

    if (first !== undefined) {
      this.list()?.setVisible(first, false);
    }
  }
}

const meta: Meta<HomeSectionList> = {
  title: 'Features/Banners/Sections',
  component: HomeSectionList,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        {
          provide: ToastService,
          useValue: {
            success: () => undefined,
            info: () => undefined,
            warning: () => undefined,
          },
        },
        { provide: ConfirmService, useValue: { confirm: async () => false } },
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
        {
          provide: SectionLookupService,
          useValue: {
            categories: () => of([{ id: 'cat-1', name: 'لوازم برقی' }]),
            brands: () => of([{ id: 'brand-1', name: 'سونی' }]),
            activeCollections: () => of([]),
          },
        },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'The sections tab of «چیدمان سایت»: eleven fixed sections plus the custom',
          'product carousels, in the order the storefront renders them.',
          '',
          '**Changes are local until «ذخیره چیدمان».** A drag, a toggle or a delete only',
          'changes the list; the save bar counts the unsaved state. A fixed section has no',
          'delete button — hiding is its only off switch.',
          '',
          '**Drag works on a desktop; the up/down menu is the phone and keyboard fallback.**',
          'The row is a CDK drop item; the save sends the whole ordered array in one PUT.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<HomeSectionList>;

/** Eleven fixed sections plus one custom carousel; «تخفیف ویژه» is hidden. */
export const Default: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: new StaticLayoutService() }],
    },
  }),
};

/** Two fixed headings overridden; an empty title would fall back to the partial's. */
export const Titled: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [
        { provide: HomeLayoutService, useValue: { get: () => of({ sections: TITLED }) } },
      ],
    },
  }),
};

/** The first paint: five skeleton rows, no layout jump. */
export const Loading: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: { get: () => NEVER } }],
    },
  }),
};

/** The fetch rejected; the retry answers with the layout. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: new FlakyLayoutService() }],
    },
  }),
};

/** The table is empty; the way out is the default layout. */
export const Empty: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: { get: () => of({ sections: [] }) } }],
    },
  }),
};

/** Everything hidden: the home page would lose every section until a save. */
export const Hidden: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [
        {
          provide: HomeLayoutService,
          useValue: {
            get: () => of({ sections: SECTIONS.map((row) => ({ ...row, isVisible: false })) }),
          },
        },
      ],
    },
  }),
};

/** One toggle flipped: the save bar turns amber and the tab badge appears. */
export const Dirty: Story = {
  render: () => ({
    template: '<app-dirty-sections-host />',
    moduleMetadata: {
      imports: [DirtySectionsHost],
      providers: [{ provide: HomeLayoutService, useValue: new StaticLayoutService() }],
    },
  }),
};
