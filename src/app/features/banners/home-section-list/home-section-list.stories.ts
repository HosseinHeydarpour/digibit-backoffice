import { AfterViewInit, Component, viewChild } from '@angular/core';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { HomeLayoutStore } from '../home-layout.store';
import type { HomeSection } from '../models/home-section.model';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionList } from './home-section-list';

const SECTIONS: readonly HomeSection[] = [
  { id: '1', type: 'slider', title: null, subtitle: null, isVisible: true, order: 1, config: null },
  {
    id: '2',
    type: 'features',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 2,
    config: null,
  },
  {
    id: '3',
    type: 'amazing',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 3,
    config: null,
  },
  {
    id: '4',
    type: 'categories',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 4,
    config: null,
  },
  {
    id: '5',
    type: 'incredible',
    title: null,
    subtitle: null,
    isVisible: false,
    order: 5,
    config: null,
  },
  { id: '6', type: 'promos', title: null, subtitle: null, isVisible: true, order: 6, config: null },
  { id: '7', type: 'newest', title: null, subtitle: null, isVisible: true, order: 7, config: null },
  {
    id: '8',
    type: 'product-list',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 8,
    config: null,
  },
  {
    id: '9',
    type: 'popular',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 9,
    config: null,
  },
  {
    id: '10',
    type: 'brands',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 10,
    config: null,
  },
  { id: '11', type: 'blog', title: null, subtitle: null, isVisible: true, order: 11, config: null },
  {
    id: '12',
    type: 'product-carousel',
    title: 'پیشنهادهای ویژه',
    subtitle: null,
    isVisible: true,
    order: 12,
    config: { source: 'category', categoryId: 'cat-1', count: 8 },
  },
];

class StaticLayoutService {
  get(): Observable<{ sections: readonly HomeSection[] }> {
    return of({ sections: SECTIONS });
  }

  save(): Observable<{ sections: readonly HomeSection[] }> {
    return of({ sections: SECTIONS });
  }

  reset(): Observable<{ sections: readonly HomeSection[] }> {
    return of({ sections: SECTIONS });
  }
}

class EmptyLayoutService extends StaticLayoutService {
  override get(): Observable<{ sections: readonly HomeSection[] }> {
    return of({ sections: [] });
  }
}

class FailingLayoutService extends StaticLayoutService {
  override get(): Observable<never> {
    return throwError(() => new Error('offline'));
  }
}

class LoadingLayoutService extends StaticLayoutService {
  override get(): Observable<never> {
    return NEVER;
  }
}

/** A host that selects the slider, so the settings panel renders. */
@Component({
  selector: 'app-selected-section-host',
  imports: [HomeSectionList],
  template: '<app-home-section-list />',
})
class SelectedSectionHost implements AfterViewInit {
  readonly list = viewChild(HomeSectionList);

  ngAfterViewInit(): void {
    this.list()?.store.select('1');
  }
}

/** A host that hides one row, so the dirty/eye state shows. */
@Component({
  selector: 'app-hidden-section-host',
  imports: [HomeSectionList],
  template: '<app-home-section-list />',
})
class HiddenSectionHost implements AfterViewInit {
  readonly list = viewChild(HomeSectionList);

  ngAfterViewInit(): void {
    this.list()?.store.toggle('2');
  }
}

const PROVIDERS = [
  { provide: HomeLayoutStore, useClass: HomeLayoutStore },
  { provide: ToastService, useValue: { success: () => undefined, info: () => undefined } },
  { provide: ConfirmService, useValue: { confirm: async () => false } },
  { provide: PreviewRefreshService, useValue: { refresh: () => undefined } },
  {
    provide: SectionLookupService,
    useValue: {
      categories: () => of([{ id: 'cat-1', name: 'لوازم برقی' }]),
      brands: () => of([{ id: 'brand-1', name: 'سونی' }]),
      activeCollections: () => of([]),
    },
  },
];

const meta: Meta<HomeSectionList> = {
  title: 'Features/Banners/Sections',
  component: HomeSectionList,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The drafts column: eleven fixed sections plus the custom carousels, in the',
          'order the storefront renders them.',
          '',
          '**A row selects a section; the eye toggles visibility; the grip reorders.**',
          'Up/down buttons are the keyboard fallback and disable at the edges. Fixed',
          'sections have no delete; their only off switch is the eye.',
          '',
          'Selecting a row swaps this column for its settings without touching the draft.',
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
      providers: [
        ...PROVIDERS,
        { provide: HomeLayoutService, useValue: new StaticLayoutService() },
      ],
    },
  }),
};

/** Selecting a row opens its settings; the back button returns to the list. */
export const Selected: Story = {
  render: () => ({
    template: '<app-selected-section-host />',
    moduleMetadata: {
      imports: [SelectedSectionHost],
      providers: [
        ...PROVIDERS,
        { provide: HomeLayoutService, useValue: new StaticLayoutService() },
      ],
    },
  }),
};

/** One eye flipped: the row dims and the store is dirty. */
export const Dirty: Story = {
  render: () => ({
    template: '<app-hidden-section-host />',
    moduleMetadata: {
      imports: [HiddenSectionHost],
      providers: [
        ...PROVIDERS,
        { provide: HomeLayoutService, useValue: new StaticLayoutService() },
      ],
    },
  }),
};

/** The first paint: six skeleton rows. */
export const Loading: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [
        ...PROVIDERS,
        { provide: HomeLayoutService, useValue: new LoadingLayoutService() },
      ],
    },
  }),
};

/** The fetch rejected; the retry answers with the layout. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [
        ...PROVIDERS,
        { provide: HomeLayoutService, useValue: new FailingLayoutService() },
      ],
    },
  }),
};

/** No sections: the way out is the default layout. */
export const Empty: Story = {
  render: () => ({
    template: '<app-home-section-list />',
    moduleMetadata: {
      providers: [...PROVIDERS, { provide: HomeLayoutService, useValue: new EmptyLayoutService() }],
    },
  }),
};
