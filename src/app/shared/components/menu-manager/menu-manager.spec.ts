import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import type { MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import { MenusDraft } from '@shared/services/menus-draft';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { MenuManager } from './menu-manager';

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
      { label: 'تماس با ما', href: '/contact', icon: 'phone' },
    ],
  },
  footer: {
    columns: [
      {
        title: 'راهنمای خرید',
        links: [
          { label: 'نحوه ثبت سفارش', href: '/faq' },
          { label: 'تماس با ما', href: '/contact' },
        ],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
      {
        title: 'قوانین و پرسش‌ها',
        links: [{ label: 'حریم خصوصی', href: '/page/privacy' }],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
      {
        title: 'درباره ما',
        links: [{ label: 'وبلاگ', href: '/blog' }],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
      {
        title: 'حساب کاربری',
        links: [{ label: 'سبد خرید', href: '/cart' }],
        isEnabled: true,
        kind: 'links',
        social: [],
      },
    ],
    texts: TEXTS,
  },
};

const TARGETS: MenuLinkTargets = {
  fixedTargets: [
    { label: 'خانه', value: '/' },
    { label: 'تماس با ما', value: '/contact' },
    { label: 'سبد خرید', value: '/cart' },
  ],
  pages: [{ label: 'صفحه — درباره ما', value: '/page/about' }],
  categories: [],
  products: [],
  blogCategories: [],
  blogPosts: [],
};

class MenusStub {
  layout: MenuLayout = LAYOUT;

  targets: MenuLinkTargets = TARGETS;

  getNever = false;

  getFail = false;

  targetsFail = false;

  saveError: unknown = null;

  readonly saveCalls: MenuLayout[] = [];

  get(): Observable<MenuLayout> {
    if (this.getNever) {
      return NEVER;
    }

    return this.getFail ? throwError(() => new Error('offline')) : of(this.layout);
  }

  save(layout: MenuLayout): Observable<MenuLayout> {
    this.saveCalls.push(layout);

    if (this.saveError !== null) {
      return throwError(() => this.saveError);
    }

    this.layout = layout;
    return of(layout);
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return this.targetsFail ? throwError(() => new Error('offline')) : of(this.targets);
  }
}

describe('MenuManager', () => {
  let fixture: ComponentFixture<MenuManager>;
  let component: MenuManager;
  let stub: MenusStub;
  let toast: { success: ReturnType<typeof vi.fn> };
  let permissions: WritableSignal<readonly string[]>;

  beforeEach(async () => {
    stub = new MenusStub();
    toast = { success: vi.fn() };
    permissions = signal(['content.view', 'content.manage']);

    if (typeof window.matchMedia !== 'function') {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    }

    await TestBed.configureTestingModule({
      imports: [MenuManager],
      providers: [
        MenusDraft,
        { provide: MenusService, useValue: stub },
        { provide: ToastService, useValue: toast },
        { provide: PERMISSIONS, useValue: permissions },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    document.body.querySelectorAll('.p-select-overlay, p-select-overlay').forEach((node) => {
      node.remove();
    });
  });

  function mount(tab: 'header' | 'footer' = 'header'): HTMLElement {
    fixture = TestBed.createComponent(MenuManager);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('initialTab', tab);
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function input(selector: string, index = 0): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(selector)[
      index
    ]!;
  }

  function click(selector: string, index = 0): void {
    const button = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      selector,
    )[index]!;
    button.click();
    fixture.detectChanges();
  }

  it('renders the header tab first and switches to the four footer columns', () => {
    const element = mount();

    expect(element.querySelectorAll('[data-header-item]')).toHaveLength(2);
    expect(input('[data-header-label]').value).toBe('صفحه اصلی');
    expect(element.querySelector('[data-footer-column]')).toBeNull();

    click('[data-menu-tab="footer"]');

    expect(element.querySelectorAll('[data-footer-column]')).toHaveLength(4);
    const titleInput = element.querySelectorAll<HTMLInputElement>('[data-footer-title]')[0]!;
    expect(titleInput.value).toBe('راهنمای خرید');
  });

  it('can open directly on the footer tab', () => {
    const element = mount('footer');

    expect(element.querySelectorAll('[data-footer-column]')).toHaveLength(4);
    expect(element.querySelector('[data-header-item]')).toBeNull();
  });

  it('saves edited header and footer fields after trimming and clears dirty', () => {
    mount();
    const label = input('[data-header-label]');
    label.value = ' خانه ';
    label.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    click('[data-menu-tab="footer"]');
    const title = input('[data-footer-title]');
    title.value = ' راهنمای خرید جدید ';
    title.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.dirty()).toBe(true);
    const saved = vi.fn();
    component.saved.subscribe(saved);
    click('[data-save-menus]');

    expect(stub.saveCalls).toHaveLength(1);
    expect(stub.saveCalls[0].header.items[0].label).toBe('خانه');
    expect(stub.saveCalls[0].footer.columns[0].title).toBe('راهنمای خرید جدید');
    expect(toast.success).toHaveBeenCalledWith('منوها ذخیره شد.');
    expect(saved).toHaveBeenCalled();
    expect(component.dirty()).toBe(false);
  });

  it('edits a header destination and icon through the draft', () => {
    mount();
    component.onHeaderHref(0, '/contact');
    component.onHeaderIcon(0, 'ticket');
    fixture.detectChanges();
    component.save();

    expect(stub.saveCalls[0].header.items[0]).toEqual({
      label: 'صفحه اصلی',
      href: '/contact',
      icon: 'ticket',
    });
  });

  it('adds and removes header items and footer links', () => {
    const element = mount();

    click('[data-header-add]');
    expect(element.querySelectorAll('[data-header-item]')).toHaveLength(3);
    click('[data-header-remove]', 2);
    expect(element.querySelectorAll('[data-header-item]')).toHaveLength(2);

    click('[data-menu-tab="footer"]');
    const rows = () => element.querySelectorAll('[data-footer-column="0"] [data-footer-link]');
    expect(rows()).toHaveLength(2);

    click('[data-footer-add="0"]');
    expect(rows()).toHaveLength(3);

    const remove = element.querySelectorAll<HTMLButtonElement>(
      '[data-footer-column="0"] [data-footer-remove-link]',
    );
    remove[remove.length - 1].click();
    fixture.detectChanges();
    expect(rows()).toHaveLength(2);
  });

  it('blocks save and shows field errors while a header label is empty', () => {
    const element = mount();
    const label = input('[data-header-label]');
    label.value = '';
    label.dispatchEvent(new Event('input'));
    label.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(element.textContent).toContain('عنوان منو الزامی است.');

    click('[data-save-menus]');

    expect(stub.saveCalls).toHaveLength(0);
    expect(element.querySelector('[data-save-error]')?.textContent).toContain(
      'خطاهای فرم را برطرف کنید.',
    );
  });

  it('shows server field errors mapped to the header and footer controls', () => {
    const element = mount();
    stub.saveError = new ApiError('VALIDATION', 'منوها معتبر نیستند.', 422, {
      'header.items[0].href': ['صفحه مقصد وجود ندارد.'],
      'footer.columns[0].links[0].href': ['صفحه مقصد وجود ندارد.'],
    });

    input('[data-header-label]').value = 'خانه';
    input('[data-header-label]').dispatchEvent(new Event('input'));
    fixture.detectChanges();
    click('[data-save-menus]');

    expect(component.saveError()).toBe('منوها معتبر نیستند.');
    expect(element.textContent).toContain('صفحه مقصد وجود ندارد.');

    click('[data-menu-tab="footer"]');
    expect(element.textContent).toContain('صفحه مقصد وجود ندارد.');
  });

  it('keeps fallback destinations when link targets fail', () => {
    stub.targetsFail = true;
    const element = mount();

    expect(component.targetsError()).toBe(true);
    expect(element.textContent).toContain('فهرست صفحه‌های سایت دریافت نشد');
    expect(component.optionsFor('/faq').some((option) => option.value === '/faq')).toBe(true);
    expect(
      component
        .optionsFor('/page/old-page')
        .some((option) => option.label === 'آدرس فعلی: /page/old-page'),
    ).toBe(true);
  });

  it('is read-only without content.manage', () => {
    permissions.set(['content.view']);
    const element = mount();

    expect(element.textContent).toContain('برای ویرایش منوی هدر و فوتر به دسترسی مدیریت محتوا');
    expect(element.querySelector('[data-save-menus]')).toBeNull();
    expect(input('[data-header-label]').disabled).toBe(true);
  });

  it('shows the loading state before the layout arrives', () => {
    stub.getNever = true;
    const element = mount();

    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows the load error and retries', () => {
    stub.getFail = true;
    const element = mount();
    expect(element.textContent).toContain('دریافت منوها ناموفق بود.');

    stub.getFail = false;
    component.retry();
    fixture.detectChanges();
    expect(element.querySelectorAll('[data-header-item]')).toHaveLength(2);
  });

  it('reorders header items by drag and keeps inputs in the new order', () => {
    const element = mount();

    expect(element.querySelectorAll('[data-header-drag-handle]')).toHaveLength(2);

    component.onHeaderDrop({ previousIndex: 0, currentIndex: 1 } as never);
    fixture.detectChanges();

    expect(component.layout().header.items.map((item) => item.label)).toEqual([
      'تماس با ما',
      'صفحه اصلی',
    ]);
    expect(input('[data-header-label]', 0).value).toBe('تماس با ما');
    expect(component.dirty()).toBe(true);
  });

  it('renders the icon shape beside every label in the icon picker', async () => {
    const element = mount();
    const select = element.querySelector('[data-header-icon="0"]') as HTMLElement;

    expect(select.tagName).toBe('P-SELECT');
    select.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const options = Array.from(document.body.querySelectorAll('[role="option"]'));
    const svgs = Array.from(document.body.querySelectorAll('[role="option"] svg path'));

    expect(options).toHaveLength(9);
    expect(svgs).toHaveLength(9);
    expect(options.map((option) => option.textContent?.trim())).toContain('سبد خرید');
  });

  it('edits the static footer texts in the footer tab', () => {
    const element = mount('footer');
    const about = element.querySelector(
      '[data-footer-text-input="aboutBody"]',
    ) as HTMLTextAreaElement;

    expect(about.value).toBe(TEXTS.aboutBody);
    about.value = ' متن تازه فوتر ';
    about.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.dirty()).toBe(true);

    component.save();

    expect(stub.saveCalls[0].footer.texts.aboutBody).toBe('متن تازه فوتر');
  });

  it('shows an empty state when the server returns no menu content', () => {
    stub.layout = {
      header: { items: [] },
      footer: { columns: [], texts: TEXTS },
    };
    const element = mount();

    expect(element.textContent).toContain('منویی ثبت نشده است.');
  });

  it('adds, edits, disables and removes footer columns including the social column', () => {
    const element = mount('footer');

    click('[data-footer-add-column]');
    expect(element.querySelectorAll('[data-footer-column]')).toHaveLength(5);
    expect(input('[data-footer-title]', 4).value).toBe('');
    click('[data-footer-remove-column]', 4);
    expect(element.querySelectorAll('[data-footer-column]')).toHaveLength(4);

    click('[data-footer-add-social]');
    expect(element.querySelectorAll('[data-footer-column]')).toHaveLength(5);
    const socialCard = element.querySelector<HTMLElement>('[data-footer-kind="social"]')!;
    expect(socialCard).not.toBeNull();
    expect(socialCard.querySelectorAll('[data-footer-social-input]')).toHaveLength(6);
    expect(socialCard.textContent).toContain('اینستاگرام');
    expect(element.querySelector<HTMLButtonElement>('[data-footer-add-social]')!.disabled).toBe(
      true,
    );

    const instagram = element.querySelector<HTMLInputElement>(
      '[data-footer-social-input="instagram"]',
    )!;
    instagram.value = 'https://instagram.com/digibit';
    instagram.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const telegram = element.querySelector<HTMLInputElement>(
      '[data-footer-social-input="telegram"]',
    )!;
    telegram.value = 'https://t.me/digibit';
    telegram.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.layout().footer.columns[4].social).toEqual([
      { network: 'instagram', href: 'https://instagram.com/digibit' },
      { network: 'telegram', href: 'https://t.me/digibit' },
    ]);

    const enabledToggle = element.querySelector<HTMLInputElement>(
      '[data-footer-enabled="4"] input[type="checkbox"]',
    )!;
    expect(enabledToggle).not.toBeNull();
    expect(enabledToggle.disabled).toBe(false);
    enabledToggle.click();
    fixture.detectChanges();
    const disabledCard = element.querySelector<HTMLElement>('[data-footer-column="4"]')!;
    expect(component.layout().footer.columns[4].isEnabled).toBe(false);
    expect(disabledCard.classList.contains('opacity-60')).toBe(true);
    expect(disabledCard.textContent).toContain('غیرفعال');

    element
      .querySelector<HTMLInputElement>('[data-footer-enabled="4"] input[type="checkbox"]')!
      .click();
    fixture.detectChanges();
    expect(component.layout().footer.columns[4].isEnabled).toBe(true);

    component.save();
    expect(stub.saveCalls).toHaveLength(1);
    expect(stub.saveCalls[0].footer.columns[4]).toEqual({
      title: 'رسانه های خبری ما',
      links: [],
      isEnabled: true,
      kind: 'social',
      social: [
        { network: 'instagram', href: 'https://instagram.com/digibit' },
        { network: 'telegram', href: 'https://t.me/digibit' },
      ],
    });
  });

  it('reorders footer columns by drag and keeps the new order in the payload', () => {
    const element = mount('footer');
    expect(element.querySelectorAll('[data-footer-column-drag-handle]')).toHaveLength(4);
    const titlesBefore = Array.from(
      element.querySelectorAll<HTMLInputElement>('[data-footer-title]'),
    ).map((field) => field.value);

    component.onFooterDrop({ previousIndex: 0, currentIndex: 2 } as never);
    fixture.detectChanges();

    const titlesAfter = Array.from(
      element.querySelectorAll<HTMLInputElement>('[data-footer-title]'),
    ).map((field) => field.value);
    expect(titlesAfter).toEqual([
      titlesBefore[1],
      titlesBefore[2],
      titlesBefore[0],
      titlesBefore[3],
    ]);
    expect(component.dirty()).toBe(true);

    component.save();
    expect(stub.saveCalls[0].footer.columns.map((column) => column.title)).toEqual(titlesAfter);
  });

  it('validates social URLs and maps server social errors to the network field', () => {
    const element = mount('footer');
    click('[data-footer-add-social]');
    const instagram = element.querySelector<HTMLInputElement>(
      '[data-footer-social-input="instagram"]',
    )!;

    instagram.value = 'instagram.com/digibit';
    instagram.dispatchEvent(new Event('input'));
    instagram.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(element.textContent).toContain(
      'لینک شبکهٔ اجتماعی باید با http:// یا https:// شروع شود.',
    );
    component.save();
    expect(stub.saveCalls).toHaveLength(0);
    expect(component.saveError()).toBe('خطاهای فرم را برطرف کنید.');

    instagram.value = 'https://instagram.com/digibit';
    instagram.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element.textContent).not.toContain(
      'لینک شبکهٔ اجتماعی باید با http:// یا https:// شروع شود.',
    );

    stub.saveError = new ApiError('VALIDATION', 'منوها معتبر نیستند.', 422, {
      'footer.columns[4].social.instagram.href': ['این لینک پذیرفته نشد.'],
    });
    component.save();
    fixture.detectChanges();
    expect(element.textContent).toContain('این لینک پذیرفته نشد.');
  });
});
