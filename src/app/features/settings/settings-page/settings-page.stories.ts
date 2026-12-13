import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { Settings } from '../models/settings.model';
import { SettingsService } from '../services/settings.service';

import { SettingsPage } from './settings-page';

const SETTINGS: Settings = {
  store: {
    name: 'دیجی‌بیت مارکت',
    description: 'فروشگاه آنلاین لوازم دیجیتال و جانبی',
    phone: '09121234567',
    email: 'info@digibit.market',
    province: 'تهران',
    city: 'تهران',
    postalCode: '1234567890',
    address: 'خیابان ولیعصر، کوچهٔ شهید نوری، پلاک ۱۲',
    logoUrl: '',
    enamadUrl: '',
    instagram: 'https://instagram.com/digibit',
    telegram: '',
    whatsapp: '',
  },
  location: {
    latitude: 29.575312,
    longitude: 52.480246,
  },
  payment: {
    gateway: 'zarinpal',
    merchantId: '11111111-1111-4111-8111-111111111111',
    merchantKeyMasked: '•••• 6789',
    hasMerchantKey: true,
    sandbox: true,
  },
  sms: {
    provider: 'kavenegar',
    sender: '10008663',
    apiKeyMasked: '•••• 4321',
    hasApiKey: true,
    otpTemplate: 'کد ورود شما: {code}',
    otpTemplateId: null,
  },
  seo: {
    metaTitle: 'دیجی‌بیت مارکت | فروشگاه لوازم دیجیتال',
    metaDescription: 'خرید آنلاین لوازم دیجیتال با ارسال سریع.',
    keywords: ['دیجی‌بیت', 'لوازم دیجیتال', 'فروشگاه آنلاین'],
    ogImage: '',
  },
};

class SettingsServiceStub {
  constructor(private readonly data: Settings = SETTINGS) {}

  get(): Observable<Settings> {
    return of(this.data);
  }

  save(): Observable<Settings> {
    return of(this.data);
  }

  testSms(): Observable<{ message: string }> {
    return of({ message: 'پیامک آزمایشی ارسال شد.' });
  }

  uploadImage(): Observable<{ url: string }> {
    return of({ url: '' });
  }
}

/** A deterministic 1200×630 stand-in; a real `/media/…` URL needs the API host. */
const OG_PREVIEW =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
      '<rect width="1200" height="630" fill="#f97316"/>' +
      '<text x="600" y="340" font-size="72" text-anchor="middle" fill="#fff">' +
      'OG 1200x630</text></svg>',
  );

const SETTINGS_WITH_OG: Settings = {
  ...SETTINGS,
  seo: { ...SETTINGS.seo, ogImage: OG_PREVIEW },
};

/** A route already sitting on the SEO tab. */
const SEO_ROUTE = {
  snapshot: { queryParamMap: convertToParamMap({ tab: 'seo' }) },
  queryParamMap: of(convertToParamMap({ tab: 'seo' })),
};

const meta: Meta<SettingsPage> = {
  title: 'Features/Settings',
  component: SettingsPage,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: PERMISSIONS, useValue: signal(['settings.write']) },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Store settings (BO-M01..M07): five tabs - store, location, payment, SMS and SEO - each with its',
          'own FormGroup, and one save for the page. The active tab lives in `?tab=`.',
          '',
          '**Secrets are write-only.** The key inputs start empty next to a «•••• 6789» mask; empty',
          'keeps the stored key, typing replaces it, and the answer only ever carries the mask.',
          '',
          '**Images upload on save.** Picking the store logo or the OG image only validates the file',
          'and shows a `blob:` preview; «ذخیرهٔ همه» sends `POST /media` and the payload carries the',
          'returned URL. «حذف تصویر» on the OG image sends an empty string, never null.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<SettingsPage>;

/** The five tabs over the seeded shop. */
export const Default: Story = {
  render: () => ({
    template: '<app-settings-page />',
    moduleMetadata: {
      providers: [{ provide: SettingsService, useValue: new SettingsServiceStub() }],
    },
  }),
};

/** The first paint: a skeleton while `GET /settings` answers. */
export const Loading: Story = {
  render: () => ({
    template: '<app-settings-page />',
    moduleMetadata: {
      providers: [
        {
          provide: SettingsService,
          useValue: { ...new SettingsServiceStub(), get: () => NEVER },
        },
      ],
    },
  }),
};

/** The payment tab: one enabled gateway, two disabled with their reason, no key input. */
export const PaymentTab: Story = {
  render: () => ({
    template: '<app-settings-page />',
    moduleMetadata: {
      providers: [
        { provide: SettingsService, useValue: new SettingsServiceStub() },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({ tab: 'payment' }) },
            queryParamMap: of(convertToParamMap({ tab: 'payment' })),
          },
        },
      ],
    },
  }),
};

/** The SEO tab with no OG image: the default-image empty state and the 1.91:1 guidance. */
export const SeoTab: Story = {
  render: () => ({
    template: '<app-settings-page />',
    moduleMetadata: {
      providers: [
        { provide: SettingsService, useValue: new SettingsServiceStub() },
        { provide: ActivatedRoute, useValue: SEO_ROUTE },
      ],
    },
  }),
};

/** A stored OG image fills the preview and shows «حذف تصویر». */
export const SeoWithImage: Story = {
  render: () => ({
    template: '<app-settings-page />',
    moduleMetadata: {
      providers: [
        { provide: SettingsService, useValue: new SettingsServiceStub(SETTINGS_WITH_OG) },
        { provide: ActivatedRoute, useValue: SEO_ROUTE },
      ],
    },
  }),
};

/** `GET /settings` failed: the retry/error block instead of a half-filled form. */
export const LoadError: Story = {
  render: () => ({
    template: '<app-settings-page />',
    moduleMetadata: {
      providers: [
        {
          provide: SettingsService,
          useValue: {
            ...new SettingsServiceStub(),
            get: () => throwError(() => new Error('offline')),
          },
        },
      ],
    },
  }),
};
