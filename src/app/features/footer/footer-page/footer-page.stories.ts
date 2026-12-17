import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import type { MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { Observable, of } from 'rxjs';

import { FooterPage } from './footer-page';

const TEXTS = {
  hours: 'هفت روز هفته پاسخگو هستیم.',
  aboutTitle: 'فروشگاه اینترنتی تست',
  aboutBody: 'متن معرفی فروشگاه تست',
  copyright: 'متن کپی‌رایت تست',
  credit: 'طراحی و توسعه تست',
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
      { title: 'راهنمای خرید', links: [{ label: 'نحوه ثبت سفارش', href: '/faq' }] },
      { title: 'قوانین و پرسش‌ها', links: [{ label: 'حریم خصوصی', href: '/page/privacy' }] },
      { title: 'درباره ما', links: [{ label: 'وبلاگ', href: '/blog' }] },
      { title: 'حساب کاربری', links: [{ label: 'سبد خرید', href: '/cart' }] },
    ],
    texts: TEXTS,
  },
};

const TARGETS: MenuLinkTargets = {
  fixedTargets: [
    { label: 'خانه', value: '/' },
    { label: 'سوالات متداول', value: '/faq' },
    { label: 'تماس با ما', value: '/contact' },
  ],
  pages: [{ label: 'صفحه — درباره ما', value: '/page/about' }],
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
          'Menu management page at /menus: edits the header menu items, static footer',
          'texts and four footer columns together. The shared editor also opens inside',
          'the site layout editor, where footer texts can be edited inside the preview.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<FooterPage>;

/** The menu management page with editable header and footer menus. */
export const Default: Story = {
  render: () => ({
    template: '<app-footer-page />',
    moduleMetadata: {
      imports: [FooterPage],
      providers: [
        { provide: MenusService, useValue: new StaticMenusService() },
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
      ],
    },
  }),
};

/** View-only access: fields are disabled and Save is absent. */
export const ReadOnly: Story = {
  render: () => ({
    template: '<app-footer-page />',
    moduleMetadata: {
      imports: [FooterPage],
      providers: [
        { provide: MenusService, useValue: new StaticMenusService() },
        { provide: PERMISSIONS, useValue: signal(['content.view']) },
      ],
    },
  }),
};
