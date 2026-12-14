import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { MediaAsset } from '../models/media.model';
import { MediaService } from '../services/media.service';

import { MediaLibrary } from './media-library';

const ASSETS: readonly MediaAsset[] = [
  {
    id: 'm1',
    fileName: 'sony-wh1000.webp',
    contentType: 'image/webp',
    size: 122_000,
    url: '/media/sony-wh1000.webp',
    title: 'هدفون سونی WH-1000',
    alt: 'هدفون بی‌سیم مشکی',
    context: 'product',
    width: 800,
    height: 800,
    createdAt: 1_728_000_000_000,
  },
  {
    id: 'm2',
    fileName: 'summer-banner.webp',
    contentType: 'image/webp',
    size: 88_000,
    url: '/media/summer-banner.webp',
    title: 'بنر تابستان',
    alt: 'بنر تخفیف تابستانه',
    context: 'banner',
    width: 1200,
    height: 400,
    createdAt: 1_727_900_000_000,
  },
  {
    id: 'm3',
    fileName: 'blog-cover.webp',
    contentType: 'image/webp',
    size: 64_000,
    url: '/media/blog-cover.webp',
    title: null,
    alt: null,
    context: 'blog',
    width: 800,
    height: 450,
    createdAt: 1_727_800_000_000,
  },
];

class StaticMediaService {
  list(): Observable<Page<MediaAsset>> {
    return of({ items: [...ASSETS], total: ASSETS.length, page: 1, pageSize: 24 });
  }
}

class FlakyMediaService {
  private failed = false;

  list(): Observable<Page<MediaAsset>> {
    if (this.failed) return of({ items: [...ASSETS], total: ASSETS.length, page: 1, pageSize: 24 });

    this.failed = true;

    return throwError(() => new Error('offline'));
  }
}

const meta: Meta<MediaLibrary> = {
  title: 'Features/Media',
  component: MediaLibrary,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: PERMISSIONS, useValue: signal(['media.manage']) },
        { provide: ToastService, useValue: { success: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Media library (UI-008): every uploaded file with its context, size and dimensions.',
          'Search by file name, title or alt; edit the title/alt in a dialog; copy the URL;',
          'delete a file the API no longer finds in use.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<MediaLibrary>;

/** Three files across product, banner and blog contexts. */
export const Default: Story = {
  render: () => ({
    template: '<app-media-library />',
    moduleMetadata: {
      providers: [{ provide: MediaService, useValue: new StaticMediaService() }],
    },
  }),
};

/** First paint: skeleton tiles. */
export const Loading: Story = {
  render: () => ({
    template: '<app-media-library />',
    moduleMetadata: {
      providers: [{ provide: MediaService, useValue: { list: () => NEVER } }],
    },
  }),
};

/** An empty library. */
export const Empty: Story = {
  render: () => ({
    template: '<app-media-library />',
    moduleMetadata: {
      providers: [
        {
          provide: MediaService,
          useValue: { list: () => of({ items: [], total: 0, page: 1, pageSize: 24 }) },
        },
      ],
    },
  }),
};

/** The fetch rejected; retry answers. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-media-library />',
    moduleMetadata: {
      providers: [{ provide: MediaService, useValue: new FlakyMediaService() }],
    },
  }),
};
