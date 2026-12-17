import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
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
        { label: 'تماس با ما', href: '/contact' },
      ],
    },
    {
      title: 'قوانین و پرسش‌ها',
      links: [{ label: 'حریم خصوصی', href: '/page/privacy' }],
    },
    {
      title: 'درباره ما',
      links: [{ label: 'وبلاگ', href: '/blog' }],
    },
    {
      title: 'حساب کاربری',
      links: [{ label: 'سبد خرید', href: '/cart' }],
    },
  ],
};

const TARGETS: FooterLinkTargets = {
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

class FooterStub {
  layout: FooterLayout = LAYOUT;

  targets: FooterLinkTargets = TARGETS;

  getNever = false;

  getFail = false;

  targetsFail = false;

  saveError: unknown = null;

  readonly saveCalls: FooterLayout[] = [];

  get(): Observable<FooterLayout> {
    if (this.getNever) {
      return NEVER;
    }

    return this.getFail ? throwError(() => new Error('offline')) : of(this.layout);
  }

  save(layout: FooterLayout): Observable<FooterLayout> {
    this.saveCalls.push(layout);

    if (this.saveError !== null) {
      return throwError(() => this.saveError);
    }

    this.layout = layout;
    return of(layout);
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return this.targetsFail ? throwError(() => new Error('offline')) : of(this.targets);
  }
}

describe('FooterPage', () => {
  let fixture: ComponentFixture<FooterPage>;
  let component: FooterPage;
  let stub: FooterStub;
  let toast: { success: ReturnType<typeof vi.fn> };
  let permissions: WritableSignal<readonly string[]>;

  beforeEach(async () => {
    stub = new FooterStub();
    toast = { success: vi.fn() };
    permissions = signal(['content.view', 'content.manage']);

    await TestBed.configureTestingModule({
      imports: [FooterPage],
      providers: [
        provideRouter([]),
        { provide: FooterService, useValue: stub },
        { provide: ToastService, useValue: toast },
        { provide: PERMISSIONS, useValue: permissions },
      ],
    }).compileComponents();
  });

  afterEach(() => fixture?.destroy());

  function mount(): HTMLElement {
    fixture = TestBed.createComponent(FooterPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function input(selector: string, index = 0): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(selector)[
      index
    ]!;
  }

  it('renders the four columns, their headings and their menu rows', () => {
    const element = mount();
    const titles = element.querySelectorAll<HTMLInputElement>('[data-footer-title]');

    expect(titles).toHaveLength(4);
    expect(titles[0].value).toBe('راهنمای خرید');
    expect(titles[3].value).toBe('حساب کاربری');
    expect(element.querySelectorAll('[data-footer-link]')).toHaveLength(5);
    expect(element.querySelectorAll('[data-footer-link-label]')[0]).toHaveProperty(
      'value',
      'نحوه ثبت سفارش',
    );
  });

  it('saves an edited heading after trimming and clears the dirty state', () => {
    const element = mount();
    const title = input('[data-footer-title]');
    title.value = ' راهنمای خرید جدید ';
    title.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.dirty()).toBe(true);
    const save = element.querySelector<HTMLButtonElement>('[data-save-footer]')!;
    expect(save.disabled).toBe(false);

    save.click();
    fixture.detectChanges();

    expect(stub.saveCalls).toHaveLength(1);
    expect(stub.saveCalls[0].columns[0].title).toBe('راهنمای خرید جدید');
    expect(toast.success).toHaveBeenCalledWith('چیدمان فوتر ذخیره شد.');
    expect(component.dirty()).toBe(false);
  });

  it('edits a link label and destination through the draft', () => {
    mount();
    component.onLabel(0, 0, ' پرسش‌های متداول ');
    component.onHref(0, 0, '/contact');
    fixture.detectChanges();

    expect(component.dirty()).toBe(true);
    component.save();
    fixture.detectChanges();

    expect(stub.saveCalls[0].columns[0].links[0]).toEqual({
      label: 'پرسش‌های متداول',
      href: '/contact',
    });
  });

  it('adds and removes a menu row in a column', () => {
    const element = mount();
    const rows = () => element.querySelectorAll('[data-footer-column="0"] [data-footer-link]');

    expect(rows()).toHaveLength(2);
    element.querySelector<HTMLButtonElement>('[data-footer-add="0"]')!.click();
    fixture.detectChanges();
    expect(rows()).toHaveLength(3);

    const removeButtons = element.querySelectorAll<HTMLButtonElement>(
      '[data-footer-column="0"] [data-footer-remove-link]',
    );
    removeButtons[removeButtons.length - 1].click();
    fixture.detectChanges();
    expect(rows()).toHaveLength(2);
  });

  it('blocks save and shows field errors while a heading is empty', () => {
    const element = mount();
    const title = input('[data-footer-title]');
    title.value = '';
    title.dispatchEvent(new Event('input'));
    title.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(element.textContent).toContain('تیتر ستون الزامی است.');

    element.querySelector<HTMLButtonElement>('[data-save-footer]')!.click();
    fixture.detectChanges();

    expect(stub.saveCalls).toHaveLength(0);
    expect(element.querySelector('[data-save-error]')?.textContent).toContain(
      'خطاهای فرم را برطرف کنید.',
    );
  });

  it('shows server field errors mapped to the link destination', () => {
    const element = mount();
    stub.saveError = new ApiError('VALIDATION', 'لینک‌های فوتر معتبر نیستند.', 422, {
      'columns[0].links[0].href': ['صفحه مقصد وجود ندارد.'],
    });

    input('[data-footer-title]').value = 'راهنما';
    input('[data-footer-title]').dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[data-save-footer]')!.click();
    fixture.detectChanges();

    expect(component.saveError()).toBe('لینک‌های فوتر معتبر نیستند.');
    expect(element.textContent).toContain('صفحه مقصد وجود ندارد.');
  });

  it('keeps current and fallback destinations when link targets fail', () => {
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
    expect(component.optionsFor('/contact').some((option) => option.value === '/contact')).toBe(
      true,
    );
  });

  it('is read-only without content.manage', () => {
    permissions.set(['content.view']);
    const element = mount();

    expect(element.textContent).toContain(
      'برای ویرایش چیدمان فوتر به دسترسی مدیریت محتوا نیاز است.',
    );
    expect(element.querySelector('[data-save-footer]')).toBeNull();
    expect(input('[data-footer-title]').disabled).toBe(true);
  });

  it('shows loading and error states and retries the load', () => {
    stub.getNever = true;
    let element = mount();

    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
    fixture.destroy();

    stub.getNever = false;
    stub.getFail = true;
    element = mount();
    expect(element.textContent).toContain('دریافت چیدمان فوتر ناموفق بود.');

    stub.getFail = false;
    component.retry();
    fixture.detectChanges();
    expect(element.querySelectorAll('[data-footer-title]')).toHaveLength(4);
  });

  it('shows an empty state when the server returns no columns', () => {
    stub.layout = { columns: [] };
    const element = mount();

    expect(element.textContent).toContain('ستونی برای فوتر ثبت نشده است.');
  });
});
