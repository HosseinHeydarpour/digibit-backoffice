import { signal } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import type { MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import { MenusDraft } from '@shared/services/menus-draft';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { MenuManager } from './menu-manager';

const TEXTS = {
  hours: 'هفت روز هفته پاسخگو هستیم.',
  aboutTitle: 'فروشگاه اینترنتی دیجی‌بیت مارکت، بررسی، انتخاب و خرید آنلاین',
  aboutBody: 'متن معرفی فروشگاه تست',
  copyright: 'متن کپی‌رایت تست',
  credit: 'طراحی و توسعه توسط دیجی‌بیت مارکت',
};

const LAYOUT: MenuLayout = {
  header: {
    items: [
      { label: 'صفحه اصلی', href: '/', icon: 'home' },
      { label: 'سوالی دارید', href: '/faq', icon: 'question' },
      { label: 'تیکت پشتیبانی', href: '/profile/tickets', icon: 'ticket' },
      { label: 'وبلاگ', href: '/blog', icon: 'blog' },
      { label: 'تماس با ما', href: '/contact', icon: 'phone' },
    ],
  },
  footer: {
    columns: [
      {
        title: 'راهنمای خرید',
        links: [
          { label: 'نحوه ثبت سفارش', href: '/faq' },
          { label: 'رویه ارسال سفارش', href: '/faq' },
          { label: 'شیوه های پرداخت', href: '/faq' },
          { label: 'رویه های بازگرداندن کالا', href: '/page/return-procedure' },
        ],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
      {
        title: 'قوانین و پرسش‌ها',
        links: [
          { label: 'حریم خصوصی', href: '/page/privacy' },
          { label: 'شرایط استفاده', href: '/page/terms' },
          { label: 'پاسخ به پرسش های متداول', href: '/faq' },
        ],
        isEnabled: true,
        kind: 'links',
        social: [],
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
        isEnabled: true,
        kind: 'links',
        social: [],
      },
      {
        title: 'حساب کاربری',
        links: [
          { label: 'ورود / ثبت‌نام', href: '/login' },
          { label: 'پیگیری سفارش', href: '/profile/orders' },
          { label: 'سبد خرید', href: '/cart' },
        ],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
      {
        title: 'رسانه های خبری ما',
        links: [],
        isEnabled: true,
        kind: 'social',
        social: [{ network: 'instagram', href: 'https://instagram.com/digibit' }],
      },
    ],
    texts: TEXTS,
  },
};

const TARGETS: MenuLinkTargets = {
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
    { label: 'تیکت پشتیبانی', value: '/profile/tickets' },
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

class StaticMenusService implements Pick<MenusService, 'get' | 'save' | 'linkTargets'> {
  get(): Observable<MenuLayout> {
    return of(LAYOUT);
  }

  save(layout: MenuLayout): Observable<MenuLayout> {
    return of(layout);
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return of(TARGETS);
  }
}

class LoadingMenusService implements Pick<MenusService, 'get' | 'linkTargets'> {
  get(): Observable<MenuLayout> {
    return NEVER;
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return NEVER;
  }
}

class FailedMenusService implements Pick<MenusService, 'get' | 'linkTargets'> {
  get(): Observable<MenuLayout> {
    return throwError(() => new Error('offline'));
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return throwError(() => new Error('offline'));
  }
}

class TargetsFailedMenusService implements Pick<MenusService, 'get' | 'linkTargets'> {
  get(): Observable<MenuLayout> {
    return of(LAYOUT);
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return throwError(() => new Error('offline'));
  }
}

class EmptyMenusService implements Pick<MenusService, 'get' | 'linkTargets'> {
  get(): Observable<MenuLayout> {
    return of({
      header: { items: [] },
      footer: {
        columns: [],
        texts: {
          hours: '',
          aboutTitle: '',
          aboutBody: '',
          copyright: '',
          credit: '',
        },
      },
    });
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return of(TARGETS);
  }
}

const meta: Meta<MenuManager> = {
  title: 'Features/Menus/Editor',
  component: MenuManager,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [{ provide: ToastService, useValue: { success: () => undefined } }],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Shared header/footer menu editor used by the /menus page and the site-layout',
          'editor drawer. Header items drag to reorder by a stable row key, choose a live',
          'page and show each icon shape in the picker; footer columns drag, enable, delete',
          'or add (including the social column with six network link fields), hold ordered',
          'menu links and editable static footer texts, and Save sends both in one PUT',
          '/admin/menus request while the draft lives in MenusDraft so the inline preview',
          'shares it.',
        ].join(' '),
      },
    },
  },
};

export default meta;
type Story = StoryObj<MenuManager>;

function withService(
  service: unknown,
  permissions: readonly string[],
  initialTab: 'header' | 'footer' = 'header',
): Story['render'] {
  return () => ({
    template: '<app-menu-manager [initialTab]="initialTab" />',
    props: { initialTab },
    moduleMetadata: {
      imports: [MenuManager],
      providers: [
        MenusDraft,
        { provide: MenusService, useValue: service },
        { provide: PERMISSIONS, useValue: signal(permissions) },
      ],
    },
  });
}

/** The header menu items on the first tab, editable. */
export const Default: Story = {
  render: withService(new StaticMenusService(), ['content.view', 'content.manage']),
};

/** The footer columns, including the social column, when opening on the footer tab. */
export const FooterTab: Story = {
  render: withService(new StaticMenusService(), ['content.view', 'content.manage'], 'footer'),
};

/** View-only access: fields are disabled and Save is absent. */
export const ReadOnly: Story = {
  render: withService(new StaticMenusService(), ['content.view']),
};

/** First paint while the menus are loading. */
export const Loading: Story = {
  render: withService(new LoadingMenusService(), ['content.view', 'content.manage']),
};

/** The request failed; retry is the way out. */
export const RequestFailed: Story = {
  render: withService(new FailedMenusService(), ['content.view', 'content.manage']),
};

/** Menus loaded but the live page list did not. */
export const TargetsFailed: Story = {
  render: withService(new TargetsFailedMenusService(), ['content.view', 'content.manage']),
};

/** The server answered with no header items or footer columns. */
export const Empty: Story = {
  render: withService(new EmptyMenusService(), ['content.view', 'content.manage']),
};
