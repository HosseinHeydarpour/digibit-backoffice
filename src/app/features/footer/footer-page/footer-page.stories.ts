import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { FooterLayout, FooterLinkTargets } from '../models/footer.model';
import { FooterService } from '../services/footer.service';

import { FooterPage } from './footer-page';

const LAYOUT: FooterLayout = {
  columns: [
    {
      title: 'راهنمای خرید',
      links: [
        { label: 'نحوه ثبت سفارش', href: '/faq' },
        { label: 'رویه ارسال سفارش', href: '/faq' },
        { label: 'شیوه های پرداخت', href: '/faq' },
        { label: 'رویه های بازگرداندن کالا', href: '/page/return-procedure' },
      ],
    },
    {
      title: 'قوانین و پرسش‌ها',
      links: [
        { label: 'حریم خصوصی', href: '/page/privacy' },
        { label: 'شرایط استفاده', href: '/page/terms' },
        { label: 'پاسخ به پرسش های متداول', href: '/faq' },
      ],
    },
    {
      title: 'درباره ما',
      links: [
        { label: 'اتاق خبر', href: '/page/about' },
        { label: 'وبلاگ', href: '/blog' },
        { label: 'فروش در فروشگاه ما', href: '/page/about' },
        { label: 'فرصت های شغلی', href: '/page/about' },
        { label: 'تماس با ما', href: '/contact' },
      ],
    },
    {
      title: 'حساب کاربری',
      links: [
        { label: 'ورود / ثبت‌نام', href: '/login' },
        { label: 'پیگیری سفارش', href: '/profile/orders' },
        { label: 'سبد خرید', href: '/cart' },
      ],
    },
  ],
};

const TARGETS: FooterLinkTargets = {
  fixedTargets: [
    { label: 'خانه', value: '/' },
    { label: 'همه محصولات', value: '/products' },
    { label: 'وبلاگ', value: '/blog' },
    { label: 'سوالات متداول', value: '/faq' },
    { label: 'تماس با ما', value: '/contact' },
    { label: 'سبد خرید', value: '/cart' },
    { label: 'ورود / ثبت‌نام', value: '/login' },
    { label: 'پروفایل من', value: '/profile' },
    { label: 'پیگیری سفارش', value: '/profile/orders' },
  ],
  pages: [
    { label: 'صفحه — درباره ما', value: '/page/about' },
    { label: 'صفحه — حریم خصوصی', value: '/page/privacy' },
    { label: 'صفحه — قوانین و مقررات', value: '/page/terms' },
    { label: 'صفحه — رویه بازگرداندن کالا', value: '/page/return-procedure' },
  ],
  categories: [],
  products: [],
  blogCategories: [],
  blogPosts: [],
};

class StaticFooterService implements Pick<FooterService, 'get' | 'save' | 'linkTargets'> {
  get(): Observable<FooterLayout> {
    return of(LAYOUT);
  }

  save(layout: FooterLayout): Observable<FooterLayout> {
    return of(layout);
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return of(TARGETS);
  }
}

class LoadingFooterService implements Pick<FooterService, 'get' | 'linkTargets'> {
  get(): Observable<FooterLayout> {
    return NEVER;
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return NEVER;
  }
}

class FailedFooterService implements Pick<FooterService, 'get' | 'linkTargets'> {
  get(): Observable<FooterLayout> {
    return throwError(() => new Error('offline'));
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return throwError(() => new Error('offline'));
  }
}

class TargetsFailedFooterService implements Pick<FooterService, 'get' | 'linkTargets'> {
  get(): Observable<FooterLayout> {
    return of(LAYOUT);
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return throwError(() => new Error('offline'));
  }
}

class EmptyFooterService implements Pick<FooterService, 'get' | 'linkTargets'> {
  get(): Observable<FooterLayout> {
    return of({ columns: [] });
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return of(TARGETS);
  }
}

const meta: Meta<FooterPage> = {
  title: 'Features/Footer',
  component: FooterPage,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: ToastService, useValue: { success: () => undefined } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Footer editor at /footer: four columns of headings and ordered menu links.',
          'Each destination is chosen from the live storefront link targets, and Save',
          'requires content.manage. Leaving with unsaved edits asks first.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<FooterPage>;

function withPermissions(service: unknown, permissions: readonly string[]): Story['render'] {
  return () => ({
    template: '<app-footer-page />',
    moduleMetadata: {
      imports: [FooterPage],
      providers: [
        { provide: FooterService, useValue: service },
        { provide: PERMISSIONS, useValue: signal(permissions) },
      ],
    },
  });
}

/** The four default columns and their links, editable. */
export const Default: Story = {
  render: withPermissions(new StaticFooterService(), ['content.view', 'content.manage']),
};

/** View-only access: fields are disabled and Save is absent. */
export const ReadOnly: Story = {
  render: withPermissions(new StaticFooterService(), ['content.view']),
};

/** First paint while the layout is loading. */
export const Loading: Story = {
  render: withPermissions(new LoadingFooterService(), ['content.view', 'content.manage']),
};

/** The layout request failed; retry is the way out. */
export const RequestFailed: Story = {
  render: withPermissions(new FailedFooterService(), ['content.view', 'content.manage']),
};

/** The layout loaded but the live page list did not. */
export const TargetsFailed: Story = {
  render: withPermissions(new TargetsFailedFooterService(), ['content.view', 'content.manage']),
};

/** The server answered with no columns. */
export const Empty: Story = {
  render: withPermissions(new EmptyFooterService(), ['content.view', 'content.manage']),
};
