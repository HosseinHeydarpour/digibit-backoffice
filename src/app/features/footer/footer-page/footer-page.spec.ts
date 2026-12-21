import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import type { MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import { of } from 'rxjs';

import { FooterPage } from './footer-page';

const TEXTS = {
  hours: 'هفت روز هفته پاسخگو هستیم.',
  aboutTitle: 'فروشگاه اینترنتی تست',
  aboutBody: 'متن معرفی فروشگاه تست',
  copyright: 'متن کپی‌رایت تست',
  credit: 'طراحی و توسعه تست',
};

const LAYOUT: MenuLayout = {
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
    texts: TEXTS,
  },
};

const TARGETS: MenuLinkTargets = {
  fixedTargets: [{ label: 'خانه', value: '/' }],
  categories: [],
  products: [],
  pages: [],
  blogCategories: [],
  blogPosts: [],
};

describe('FooterPage', () => {
  let fixture: ComponentFixture<FooterPage>;
  let component: FooterPage;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterPage],
      providers: [
        provideRouter([]),
        {
          provide: MenusService,
          useValue: {
            get: () => of(LAYOUT),
            save: (layout: MenuLayout) => of(layout),
            linkTargets: () => of(TARGETS),
          },
        },
        { provide: ToastService, useValue: { success: vi.fn() } },
        {
          provide: PERMISSIONS,
          useValue: signal(['content.view', 'content.manage']),
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the menu management page and tracks the manager draft', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('مدیریت منوها');
    expect(element.querySelector('app-menu-manager')).not.toBeNull();
    expect(component.hasUnsavedChanges()).toBe(false);

    const label = element.querySelector<HTMLInputElement>('[data-header-label]')!;
    label.value = 'خانه';
    label.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.hasUnsavedChanges()).toBe(true);
  });
});
