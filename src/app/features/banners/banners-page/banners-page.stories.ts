import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { of } from 'rxjs';

import { BannersService } from '../services/banners.service';

import { BannersPage } from './banners-page';

const meta: Meta<BannersPage> = {
  title: 'Features/Banners/Page',
  component: BannersPage,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: BannersService, useValue: { list: () => of([]) } },
        { provide: ToastService, useValue: { success: () => undefined, warning: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => false } },
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
      ],
    }),
  ],
};

export default meta;
type Story = StoryObj<BannersPage>;

/** The page opens on the sections tab, with the preview beside it on desktop. */
export const Default: Story = {};
