import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import type { MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { HomeSection } from '../models/home-section.model';
import { BannersService } from '../services/banners.service';
import { HomeLayoutService } from '../services/home-layout.service';

import { BannersPage } from './banners-page';

function section(overrides: Partial<HomeSection> = {}): HomeSection {
  return {
    id: '1',
    type: 'slider',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 1,
    config: null,
    ...overrides,
  };
}

const CUSTOM = section({
  id: 'c1',
  type: 'product-carousel',
  title: 'ویژه',
  subtitle: null,
  order: 2,
  config: { source: 'newest', count: 8 },
});

const LAYOUT = { sections: [section(), CUSTOM] };

const MENUS: MenuLayout = {
  header: { items: [{ label: 'صفحه اصلی', href: '/', icon: 'home' }] },
  footer: {
    columns: [
      {
        title: 'راهنما',
        links: [{ label: 'سوالات', href: '/faq' }],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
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

class LayoutStub {
  rows: readonly HomeSection[] = LAYOUT.sections;

  hang = false;

  fail = false;

  saveError: unknown = null;

  saveCalls: { sections: readonly unknown[] }[] = [];

  resetCalls = 0;

  get(): Observable<{ sections: readonly HomeSection[] }> {
    if (this.hang) {
      return NEVER;
    }

    return this.fail ? throwError(() => new Error('offline')) : of({ sections: this.rows });
  }

  save(input: { sections: readonly unknown[] }) {
    this.saveCalls.push(input);

    if (this.saveError !== null) {
      return throwError(() => this.saveError);
    }

    this.rows = (input.sections as HomeSection[]).map((row, index) => ({
      ...row,
      id: row.id ?? `new-${index}`,
      order: index + 1,
    }));

    return of({ sections: this.rows });
  }

  reset() {
    this.resetCalls++;
    this.rows = [section()];
    return of({ sections: this.rows });
  }
}

describe('BannersPage (BO-UI-03..07)', () => {
  let fixture: ComponentFixture<BannersPage>;
  let layout: LayoutStub;
  let toast: {
    success: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let permissions: WritableSignal<readonly string[]>;
  let menusSave: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    layout = new LayoutStub();
    toast = { success: vi.fn(), info: vi.fn(), warning: vi.fn() };
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    permissions = signal(['content.view', 'content.manage']);
    menusSave = vi.fn((next: MenuLayout) => of(next));

    await TestBed.configureTestingModule({
      imports: [BannersPage],
      providers: [
        { provide: HomeLayoutService, useValue: layout },
        {
          provide: BannersService,
          useValue: {
            list: () => of([]),
            get: () => of(null),
            remove: () => of(void 0),
            reorder: () => of(),
            setStatus: () => of(null),
            upload: () => of({ url: '' }),
            create: () => of(null),
            update: () => of(null),
          },
        },
        {
          provide: MenusService,
          useValue: {
            get: () => of(MENUS),
            save: menusSave,
            linkTargets: () => of(MENU_TARGETS),
          },
        },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
        { provide: PERMISSIONS, useValue: permissions },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    document.body.style.overflow = '';
  });

  function mount(): void {
    fixture = TestBed.createComponent(BannersPage);
    fixture.detectChanges();
  }

  it('renders the three regions without the old header or tabs', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-editor-topbar]')).not.toBeNull();
    expect(element.querySelector('app-home-section-list')).not.toBeNull();
    expect(element.querySelector('app-site-preview')).not.toBeNull();
    expect(element.querySelector('app-page-header')).toBeNull();
    expect(element.querySelector('[role="tablist"]')).toBeNull();
    expect(element.textContent).not.toContain('بنرها');
  });

  it('changes the iframe page and device from the topbar', () => {
    mount();
    const state = fixture.componentInstance.preview;
    const frame = () => fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement;

    fixture.componentInstance.setPage('/products');
    fixture.detectChanges();
    expect(state.page()).toBe('/products');
    expect(frame().getAttribute('src')).toContain('/products');

    fixture.componentInstance.setDevice('tablet');
    fixture.detectChanges();
    const site = fixture.debugElement.query(
      (debugElement) => debugElement.name === 'app-site-preview',
    );

    expect(state.device()).toBe('tablet');
    expect((site.componentInstance as { frameClass: () => string }).frameClass()).toContain(
      'w-[768px]',
    );
  });

  it('refreshes the frame with a new cache buster', () => {
    mount();
    const before = (
      fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement
    ).getAttribute('src');

    fixture.componentInstance.reloadPreview();
    fixture.detectChanges();

    const after = (fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement).getAttribute(
      'src',
    );

    expect(after).not.toBe(before);
  });

  it('keeps save disabled on a clean layout and enables it after a draft change', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;
    const save = element.querySelector('[data-save-layout]') as HTMLButtonElement;

    expect(save.disabled).toBe(true);

    const list = fixture.debugElement.query(
      (debugElement) => debugElement.name === 'app-home-section-list',
    ).componentInstance as { store: { toggle(id: string): void } };

    list.store.toggle('1');
    fixture.detectChanges();

    expect(save.disabled).toBe(false);
    expect(element.querySelector('[data-dirty-badge]')).not.toBeNull();
  });

  it('saves from the topbar and shows the success toast', () => {
    mount();
    const page = fixture.componentInstance;

    page.store.toggle('1');
    page.save();
    fixture.detectChanges();

    expect(layout.saveCalls).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledWith('چیدمان صفحه اصلی ذخیره شد.');
  });

  it('shows a 422 message above the editor and keeps the draft', () => {
    layout.saveError = new ApiError('VALIDATION', 'چیدمان معتبر نیست.', 422, {
      'sections[0].title': ['عنوان کاروسل باید بین ۱ تا ۶۰ کاراکتر باشد.'],
    });
    mount();
    const page = fixture.componentInstance;

    page.store.toggle('1');
    page.save();
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector('[data-save-error]') as HTMLElement;
    expect(banner.textContent).toContain('عنوان کاروسل باید بین ۱ تا ۶۰ کاراکتر باشد.');
    expect(page.store.dirty()).toBe(true);
  });

  it('resets only after the confirmation', async () => {
    mount();
    const page = fixture.componentInstance;
    page.store.toggle('1');

    confirm.confirm.mockResolvedValue(false);
    await page.resetLayout();
    expect(confirm.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('کاروسل‌های سفارشی') }),
    );
    expect(layout.resetCalls).toBe(0);

    confirm.confirm.mockResolvedValue(true);
    await page.resetLayout();
    expect(layout.resetCalls).toBe(1);
  });

  it('opens the sections in a drawer on a phone', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('[data-open-sections]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.sectionsOpen()).toBe(true);
    expect(element.querySelector('[data-sections-drawer]')).not.toBeNull();
  });

  it('opens the banner drawer from the slider settings without touching the draft', () => {
    mount();
    const page = fixture.componentInstance;
    page.store.toggle('1');
    page.store.select('1');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[data-manage-slides]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.slidesOpen()).toBe(true);
    expect(document.body.querySelector('app-banner-grid')).not.toBeNull();
    expect(page.store.dirty()).toBe(true);

    page.slidesOpen.set(false);
    fixture.detectChanges();

    expect(document.body.querySelector('app-banner-grid')).toBeNull();
    expect(page.store.dirty()).toBe(true);
  });

  it('toggles full screen, locks the body and exits with Escape', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('[data-toggle-fullscreen]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.fullscreen()).toBe(true);
    expect(element.querySelector('[data-editor-shell]')?.classList).toContain('fixed');
    expect(document.body.style.overflow).toBe('hidden');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(fixture.componentInstance.fullscreen()).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('opens the shared menu drawer from the topbar and refreshes the preview after save', () => {
    mount();
    const page = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    (element.querySelector('[data-open-menus]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page.menuOpen()).toBe(true);
    expect(document.body.querySelector('app-menu-manager')).not.toBeNull();

    page.onMenusSaved();
    fixture.detectChanges();

    expect(page.menuOpen()).toBe(false);
  });

  it('opens the menu drawer on the footer tab when the preview reports it', () => {
    mount();
    const page = fixture.componentInstance;

    page.openMenusFor('footer');
    fixture.detectChanges();

    expect(page.menuOpen()).toBe(true);
    expect(page.menuTab()).toBe('footer');
  });

  it('hides every write control without content.manage', () => {
    permissions.set(['content.view']);
    mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-save-layout]')).toBeNull();
    expect(element.querySelector('[data-reset-layout]')).toBeNull();
    expect(element.querySelector('[data-open-sections]')).not.toBeNull();
  });

  it('keeps inline footer text edits in the menu draft and saves them from the topbar', () => {
    mount();
    const page = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const save = element.querySelector('[data-save-layout]') as HTMLButtonElement;

    expect(save.disabled).toBe(true);
    expect(page.footerTexts()?.aboutBody).toBe(MENUS.footer.texts.aboutBody);

    page.onFooterText({ field: 'aboutBody', value: ' متن تازه ' });
    fixture.detectChanges();

    expect(page.menus.layout().footer.texts.aboutBody).toBe(' متن تازه ');
    expect(page.footerTexts()?.aboutBody).toBe(' متن تازه ');
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(element.querySelector('[data-dirty-badge]')).not.toBeNull();
    expect(save.disabled).toBe(false);

    save.click();
    fixture.detectChanges();

    expect(menusSave).toHaveBeenCalledTimes(1);
    const saved = (menusSave.mock.calls[0] as [MenuLayout])[0];
    expect(saved.footer.texts.aboutBody).toBe('متن تازه');
    expect(page.menus.dirty()).toBe(false);
    expect(page.dirty()).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('منوها ذخیره شد.');
  });

  it('ignores inline footer edits without content.manage', () => {
    permissions.set(['content.view']);
    mount();
    const page = fixture.componentInstance;

    page.onFooterText({ field: 'credit', value: 'تغییر غیرمجاز' });

    expect(page.menus.layout().footer.texts.credit).toBe(MENUS.footer.texts.credit);
    expect(page.hasUnsavedChanges()).toBe(false);
  });

  it('discards the menu draft and refreshes the preview when the dirty menu drawer closes', async () => {
    mount();
    const page = fixture.componentInstance;

    page.onFooterText({ field: 'credit', value: 'متن ذخیره‌نشده' });
    page.openMenus();
    expect(page.menuOpen()).toBe(true);

    confirm.confirm.mockResolvedValueOnce(false);
    await page.onMenuDrawerVisibility(false);
    expect(page.menuOpen()).toBe(true);
    expect(page.menus.dirty()).toBe(true);

    confirm.confirm.mockResolvedValueOnce(true);
    await page.onMenuDrawerVisibility(false);
    expect(page.menuOpen()).toBe(false);
    expect(page.menus.dirty()).toBe(false);
    expect(page.footerTexts()?.credit).toBe(MENUS.footer.texts.credit);
  });

  it('shows the list loading state until the answer', () => {
    layout.hang = true;
    fixture = TestBed.createComponent(BannersPage);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[aria-label="در حال بارگذاری چیدمان"]'),
    ).not.toBeNull();
  });

  it('asks before leaving with a draft and lets a clean page go', () => {
    mount();
    const page = fixture.componentInstance;
    const event = new Event('beforeunload', { cancelable: true });

    page.store.toggle('1');
    page.onBeforeUnload(event as BeforeUnloadEvent);
    expect(event.defaultPrevented).toBe(true);

    page.store.reset();
    fixture.detectChanges();
    const clean = new Event('beforeunload', { cancelable: true });
    page.onBeforeUnload(clean as BeforeUnloadEvent);
    expect(clean.defaultPrevented).toBe(false);
  });
});
