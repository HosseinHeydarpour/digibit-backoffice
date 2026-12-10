import { signal } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { of } from 'rxjs';

import { PreviewRefreshService } from '../preview-refresh';
import { BannersService } from '../services/banners.service';

import { BannerDrawer } from './banner-drawer';

const mockBanners = {
  list: () => of([]),
  get: () => of(null),
  remove: () => of(void 0),
  reorder: () => of(),
  setStatus: () => of(null),
  upload: () => of({ url: '' }),
  create: () => of(null),
  update: () => of(null),
};

const meta: Meta<BannerDrawer> = {
  title: 'Features/Banners/BannerDrawer',
  component: BannerDrawer,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        { provide: BannersService, useValue: mockBanners },
        { provide: ToastService, useValue: { success: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => false } },
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
        { provide: PreviewRefreshService, useValue: { refresh: () => undefined } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'The banner grid, moved out of the old tab and into a drawer opened from the',
          'slider section’s «مدیریت اسلایدها». The grid keeps its cards, filters,',
          'ordering and dialogs; closing the drawer never touches the layout draft.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<BannerDrawer>;

/** The drawer open with the banner grid inside (empty catalogue stub). */
export const Open: Story = {
  render: () => ({
    props: { visible: true },
    template: '<app-banner-drawer [visible]="visible" />',
  }),
};
