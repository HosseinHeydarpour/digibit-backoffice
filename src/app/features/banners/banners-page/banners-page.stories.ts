import { AfterViewInit, Component, signal, viewChild } from '@angular/core';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { HomeSection } from '../models/home-section.model';
import { HomeLayoutService } from '../services/home-layout.service';

import { BannersPage } from './banners-page';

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

const LAYOUT = { sections: SECTIONS };

const MENUS: MenuLayout = {
  header: { items: [{ label: 'صفحه اصلی', href: '/', icon: 'home' }] },
  footer: {
    columns: [
      { title: 'راهنما', links: [], isEnabled: true, kind: 'links', social: [] },
      { title: 'قوانین', links: [], isEnabled: true, kind: 'links', social: [] },
      { title: 'درباره', links: [], isEnabled: true, kind: 'links', social: [] },
      { title: 'حساب', links: [], isEnabled: true, kind: 'links', social: [] },
    ],
    texts: {
      hours: 'هفت روز هفته پاسخگو هستیم.',
      aboutTitle: 'فروشگاه اینترنتی تست',
      aboutBody: 'متن معرفی فروشگاه تست',
      copyright: 'متن کپی‌رایت تست',
      credit: 'طراحی و توسعه تست',
    },
  },
};

const MENU_TARGETS: MenuLinkTargets = {
  fixedTargets: [{ label: 'خانه', value: '/' }],
  categories: [],
  products: [],
  pages: [],
  blogCategories: [],
  blogPosts: [],
};

class StaticMenusService {
  get(): Observable<MenuLayout> {
    return of(MENUS);
  }

  save(layout: MenuLayout): Observable<MenuLayout> {
    return of(layout);
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return of(MENU_TARGETS);
  }
}

class StaticLayoutService {
  get(): Observable<{ sections: readonly HomeSection[] }> {
    return of(LAYOUT);
  }

  save(): Observable<{ sections: readonly HomeSection[] }> {
    return of(LAYOUT);
  }

  reset(): Observable<{ sections: readonly HomeSection[] }> {
    return of(LAYOUT);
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

/** A host that opens full screen after the page has loaded. */
@Component({
  selector: 'app-fullscreen-host',
  imports: [BannersPage],
  template: '<app-banners-page />',
})
class FullscreenHost implements AfterViewInit {
  readonly page = viewChild(BannersPage);

  ngAfterViewInit(): void {
    this.page()?.preview.toggleFullscreen();
  }
}

/** A host that flips a toggle, so the dirty badge and the save button show. */
@Component({
  selector: 'app-dirty-editor-host',
  imports: [BannersPage],
  template: '<app-banners-page />',
})
class DirtyEditorHost implements AfterViewInit {
  readonly page = viewChild(BannersPage);

  ngAfterViewInit(): void {
    const store = this.page()?.store;
    const first = store?.sections()[0];

    if (store && first) {
      store.toggle(first.id);
    }
  }
}

const PROVIDERS = [
  {
    provide: ToastService,
    useValue: { success: () => undefined, info: () => undefined, warning: () => undefined },
  },
  { provide: ConfirmService, useValue: { confirm: async () => false } },
  { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
  { provide: MenusService, useValue: new StaticMenusService() },
];

const meta: Meta<BannersPage> = {
  title: 'Features/Banners/Editor',
  component: BannersPage,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [...PROVIDERS],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'The full-height layout editor: a compact topbar, a drafts column and the live',
          'preview. There is no page header and no tab strip; the banner grid now lives in',
          'the slider section’s «مدیریت اسلایدها» drawer.',
          '',
          '**The draft is local until «ذخیره».** The topbar save button is enabled only for',
          'a changed, valid layout; the page guard asks before leaving with one.',
          '',
          '**Below `xl`** the drafts column becomes a drawer opened from «سکشن‌ها», and the',
          'topbar wraps onto a second row.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<BannersPage>;

/** The default desktop editor with the seeded layout. */
export const Default: Story = {
  render: () => ({
    template: '<app-banners-page />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: new StaticLayoutService() }],
    },
  }),
};

/** The first paint: the column skeletons, no layout jump. */
export const Loading: Story = {
  render: () => ({
    template: '<app-banners-page />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: new LoadingLayoutService() }],
    },
  }),
};

/** The fetch rejected; the column offers retry without hiding the preview. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-banners-page />',
    moduleMetadata: {
      providers: [{ provide: HomeLayoutService, useValue: new FailingLayoutService() }],
    },
  }),
};

/** One toggle flipped: the topbar badge and the save button turn on. */
export const Dirty: Story = {
  render: () => ({
    template: '<app-dirty-editor-host />',
    moduleMetadata: {
      imports: [DirtyEditorHost],
      providers: [{ provide: HomeLayoutService, useValue: new StaticLayoutService() }],
    },
  }),
};

/** Full screen: the whole editor fills the viewport and the column stays. */
export const Fullscreen: Story = {
  render: () => ({
    template: '<app-fullscreen-host />',
    moduleMetadata: {
      imports: [FullscreenHost],
      providers: [{ provide: HomeLayoutService, useValue: new StaticLayoutService() }],
    },
  }),
};
