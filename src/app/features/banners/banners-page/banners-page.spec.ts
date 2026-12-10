import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { of } from 'rxjs';

import type { HomeSection } from '../models/home-section.model';
import { PreviewRefreshService } from '../preview-refresh';
import { BannersService } from '../services/banners.service';
import { HomeLayoutService } from '../services/home-layout.service';
import { SitePreview } from '../site-preview/site-preview';

import { BannersPage } from './banners-page';

const SECTION: HomeSection = {
  id: 'section-1',
  type: 'slider',
  title: null,
  isVisible: true,
  order: 1,
  config: null,
};

const LAYOUT = { sections: [SECTION] };

describe('BannersPage (BO-L18)', () => {
  let fixture: ComponentFixture<BannersPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BannersPage],
      providers: [
        provideRouter([]),
        { provide: BannersService, useValue: { list: () => of([]) } },
        {
          provide: HomeLayoutService,
          useValue: {
            get: () => of(LAYOUT),
            save: () => of(LAYOUT),
            reset: () => of(LAYOUT),
          },
        },
        { provide: ToastService, useValue: { success: vi.fn(), warning: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(false) } },
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.style.overflow = '';
  });

  function mount(): void {
    fixture = TestBed.createComponent(BannersPage);
    fixture.detectChanges();
  }

  it('renders the header and both tabs, with sections active by default', () => {
    mount();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.textContent).toContain('چیدمان سایت');
    expect(element.textContent).toContain('سکشن‌ها');
    expect(element.textContent).toContain('بنرها');
    expect(element.querySelector('#panel-sections')?.hasAttribute('hidden')).toBe(false);
    expect(element.querySelector('#panel-banners')?.hasAttribute('hidden')).toBe(true);
  });

  it('switches to the banner grid and marks the tab selected', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll<HTMLButtonElement>('[role="tab"]');

    tabs[1].click();
    fixture.detectChanges();

    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
    expect(element.querySelector('#panel-banners')?.hasAttribute('hidden')).toBe(false);
    expect(element.querySelector('#panel-sections')?.hasAttribute('hidden')).toBe(true);
  });

  it('offers the create action only to a manager on the banners tab', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-create-banner]')).toBeNull();

    element.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1].click();
    fixture.detectChanges();

    expect(element.querySelector('[data-create-banner]')).not.toBeNull();
  });

  it('opens the tab named in the URL and mirrors later query changes', async () => {
    const router = TestBed.inject(Router);
    fixture = TestBed.createComponent(BannersPage);
    fixture.detectChanges();

    await router.navigate([], { queryParams: { tab: 'banners' } });
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('banners');

    await router.navigate([], { queryParams: { tab: 'sections' } });
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('sections');
  });

  it('writes the tab with replaceUrl and merge', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    mount();

    fixture.componentInstance.selectTab('banners');

    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { tab: 'banners' },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      }),
    );
  });

  it('uses the sticky desktop layout and toggles the preview on a phone', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;
    const wrapper = element.querySelector('.grid') as HTMLElement;
    const aside = element.querySelector('#site-preview-panel') as HTMLElement;
    const toggle = element.querySelector(
      '[aria-controls="site-preview-panel"]',
    ) as HTMLButtonElement;

    expect(wrapper.className).toContain('xl:grid-cols-[minmax(0,1fr)_420px]');
    expect(aside.className).toContain('xl:sticky');
    expect(aside.className).toContain('hidden');
    expect(toggle.className).toContain('max-sm:min-h-11');

    toggle.click();
    fixture.detectChanges();

    expect(aside.className).not.toContain('hidden');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('passes the refresh version to the preview', () => {
    mount();
    const preview = TestBed.inject(PreviewRefreshService);
    const site = fixture.debugElement.query(By.directive(SitePreview))
      .componentInstance as SitePreview;

    preview.refresh();
    fixture.detectChanges();

    expect(site.refreshKey()).toBe(1);
  });

  it('delegates unsaved layout changes and marks the sections tab', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;
    const list = fixture.componentInstance.sections();

    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(element.textContent).not.toContain('ذخیره‌نشده');

    list?.setVisible(SECTION, false);
    fixture.detectChanges();

    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    expect(element.textContent).toContain('ذخیره‌نشده');
  });

  it('toggles the full-screen preview, locks the body and exits on Escape', () => {
    mount();
    const element = fixture.nativeElement as HTMLElement;
    const aside = element.querySelector('#site-preview-panel') as HTMLElement;
    const toggle = element.querySelector('[data-toggle-fullscreen]') as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();

    expect(aside.classList).toContain('fixed');
    expect(aside.classList).toContain('inset-0');
    expect(aside.classList).toContain('z-50');
    expect((element.querySelector('app-site-preview') as HTMLElement).classList).toContain(
      'flex-1',
    );
    expect(document.body.style.overflow).toBe('hidden');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(aside.classList).not.toContain('fixed');
    expect(document.body.style.overflow).toBe('');
  });
});
