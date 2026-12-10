import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { of } from 'rxjs';

import type { HomeSection } from '../models/home-section.model';
import { BannersService } from '../services/banners.service';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { BannersPage } from './banners-page';

const SECTIONS: readonly HomeSection[] = [
  { id: '1', type: 'slider', title: null, isVisible: true, order: 1, config: null },
  { id: '2', type: 'features', title: null, isVisible: true, order: 2, config: null },
  { id: '3', type: 'amazing', title: null, isVisible: true, order: 3, config: null },
  { id: '4', type: 'categories', title: null, isVisible: false, order: 4, config: null },
];

const LAYOUT = { sections: SECTIONS };

const meta: Meta<BannersPage> = {
  title: 'Features/Banners/Page',
  component: BannersPage,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: BannersService, useValue: { list: () => of([]) } },
        {
          provide: HomeLayoutService,
          useValue: {
            get: () => of(LAYOUT),
            save: () => of(LAYOUT),
            reset: () => of(LAYOUT),
          },
        },
        { provide: ToastService, useValue: { success: () => undefined, warning: () => undefined } },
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
};

export default meta;
type Story = StoryObj<BannersPage>;

/** The page opens on the sections tab, with the preview beside it on desktop. */
export const Default: Story = {};
