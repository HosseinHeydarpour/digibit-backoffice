import { Component, inject } from '@angular/core';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { Observable, of } from 'rxjs';

import { HomeLayoutStore } from '../home-layout.store';
import type { HomeSection } from '../models/home-section.model';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionSettings } from './home-section-settings';

const SLIDER: HomeSection = {
  id: '1',
  type: 'slider',
  title: null,
  subtitle: null,
  isVisible: true,
  order: 1,
  config: null,
};

const CUSTOM: HomeSection = {
  id: 'c1',
  type: 'product-carousel',
  title: 'پیشنهادهای ویژه',
  subtitle: null,
  isVisible: true,
  order: 1,
  config: { source: 'category', categoryId: 'cat-1', count: 8 },
};

function layoutService(sections: readonly HomeSection[]) {
  return {
    get: (): Observable<{ sections: readonly HomeSection[] }> => of({ sections }),
    save: (): Observable<{ sections: readonly HomeSection[] }> => of({ sections }),
    reset: (): Observable<{ sections: readonly HomeSection[] }> => of({ sections }),
  };
}

/** Loads the store, then renders the first section's settings. */
@Component({
  selector: 'app-settings-host',
  imports: [HomeSectionSettings],
  template: `
    @if (store.sections()[0]; as section) {
      <app-home-section-settings [section]="section" />
    }
  `,
})
class SettingsHost {
  readonly store = inject(HomeLayoutStore);

  constructor() {
    this.store.load();
  }
}

const PROVIDERS = [
  { provide: HomeLayoutStore, useClass: HomeLayoutStore },
  { provide: ToastService, useValue: { success: () => undefined } },
  { provide: PreviewRefreshService, useValue: { refresh: () => undefined } },
  { provide: ConfirmService, useValue: { confirm: async () => false } },
  {
    provide: SectionLookupService,
    useValue: {
      categories: () => of([{ id: 'cat-1', name: 'لوازم جانبی' }]),
      brands: () => of([{ id: 'brand-1', name: 'سونی' }]),
      activeCollections: () => of([{ id: 'col-1', name: 'ویژه', type: 'manual' }]),
    },
  },
];

const meta: Meta<HomeSectionSettings> = {
  title: 'Features/Banners/Settings',
  component: HomeSectionSettings,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The selected section’s settings: title and visibility for every type, a',
          'collection for the fixed product sections, and source/category/brand/count for',
          'a custom carousel.',
          '',
          '**Saving is a page action.** Every field writes into the draft store; the back',
          'button only clears the selection, so edits survive the return to the list.',
          '',
          'A fixed title may be empty (the partial keeps its default); a custom title is',
          'required and keeps save disabled until typed.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<HomeSectionSettings>;

/** The slider: title, visibility, and «مدیریت اسلایدها». */
export const Slider: Story = {
  render: () => ({
    template: '<app-settings-host />',
    moduleMetadata: {
      imports: [SettingsHost],
      providers: [...PROVIDERS, { provide: HomeLayoutService, useValue: layoutService([SLIDER]) }],
    },
  }),
};

/** A custom carousel: title, source, dependent category, count and collection. */
export const CustomCarousel: Story = {
  render: () => ({
    template: '<app-settings-host />',
    moduleMetadata: {
      imports: [SettingsHost],
      providers: [...PROVIDERS, { provide: HomeLayoutService, useValue: layoutService([CUSTOM]) }],
    },
  }),
};
