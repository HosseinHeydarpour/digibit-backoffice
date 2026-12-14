import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { MediaAsset } from '../models/media.model';
import { MediaService } from '../services/media.service';

import { MediaLibrary } from './media-library';

const ASSETS: readonly MediaAsset[] = [
  {
    id: 'm1',
    fileName: 'headphone.webp',
    contentType: 'image/webp',
    size: 120_000,
    url: '/media/headphone.webp',
    title: 'هدفون سونی',
    alt: 'هدفون مشکی',
    context: 'product',
    width: 800,
    height: 800,
    createdAt: 1_728_000_000_000,
  },
  {
    id: 'm2',
    fileName: 'banner.webp',
    contentType: 'image/webp',
    size: 80_000,
    url: '/media/banner.webp',
    title: null,
    alt: null,
    context: 'banner',
    width: 1200,
    height: 400,
    createdAt: 1_727_900_000_000,
  },
];

class MediaServiceStub {
  assets: readonly MediaAsset[] = ASSETS;

  hang = false;

  failWith: string | null = null;

  upload = vi.fn(() => of({}));
  updateMeta = vi.fn(() => of({}));
  remove = vi.fn(() => of(undefined));

  list(): Observable<Page<MediaAsset>> {
    if (this.hang) return NEVER;

    return this.failWith === null
      ? of({ items: [...this.assets], total: this.assets.length, page: 1, pageSize: 24 })
      : throwError(() => new Error(this.failWith ?? 'failed'));
  }
}

async function settle(fixture: ComponentFixture<MediaLibrary>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('MediaLibrary (UI-008)', () => {
  let fixture: ComponentFixture<MediaLibrary>;
  let component: MediaLibrary;
  let service: MediaServiceStub;
  let toast: { success: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = new MediaServiceStub();
    toast = { success: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [MediaLibrary],
      providers: [
        { provide: MediaService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
        { provide: PERMISSIONS, useValue: signal(['media.manage']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MediaLibrary);
    component = fixture.componentInstance;
    await settle(fixture);
  });

  it('renders every asset with its context and file data', () => {
    const text = fixture.nativeElement.textContent;

    expect(fixture.nativeElement.querySelectorAll('[data-media-id]').length).toBe(2);
    expect(text).toContain('هدفون سونی');
    expect(text).toContain('product');
    expect(text).toContain('banner');
  });

  it('opens the meta dialog with the asset values and saves them', () => {
    component.openEdit(ASSETS[0]);
    expect(component.editOpen()).toBe(true);
    expect(component.form.value.title).toBe('هدفون سونی');

    component.form.setValue({ title: 'هدفون WH-1000', alt: 'هدفون بی‌سیم' });
    component.saveMeta();

    expect(service.updateMeta).toHaveBeenCalledWith('m1', 'هدفون WH-1000', 'هدفون بی‌سیم');
    expect(toast.success).toHaveBeenCalledWith('اطلاعات فایل ذخیره شد.');
  });

  it('deletes after the confirmation', async () => {
    await component.remove(ASSETS[1]);

    expect(service.remove).toHaveBeenCalledWith('m2');
    expect(toast.success).toHaveBeenCalledWith('فایل حذف شد.');
  });

  it('shows an error when the API refuses a referenced file', async () => {
    service.remove = vi.fn(() => throwError(() => new Error('used')));

    await component.remove(ASSETS[0]);

    expect(component.error()).toContain('حذف فایل ناموفق');
  });

  it('hides upload and row actions without media.manage', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [MediaLibrary],
      providers: [
        { provide: MediaService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
        { provide: PERMISSIONS, useValue: signal([]) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MediaLibrary);
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-media-upload]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-edit-media]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-delete-media]')).toBeNull();
  });

  it('shows the skeleton and recovers from a failed load', async () => {
    TestBed.resetTestingModule();
    const hanging = new MediaServiceStub();
    hanging.hang = true;

    await TestBed.configureTestingModule({
      imports: [MediaLibrary],
      providers: [
        { provide: MediaService, useValue: hanging },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
        { provide: PERMISSIONS, useValue: signal(['media.manage']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MediaLibrary);
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('[aria-busy="true"]')).toBeTruthy();

    TestBed.resetTestingModule();
    const flaky = new MediaServiceStub();
    flaky.failWith = 'boom';

    await TestBed.configureTestingModule({
      imports: [MediaLibrary],
      providers: [
        { provide: MediaService, useValue: flaky },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
        { provide: PERMISSIONS, useValue: signal(['media.manage']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MediaLibrary);
    await settle(fixture);
    expect(fixture.nativeElement.textContent).toContain('دریافت کتابخانهٔ رسانه ناموفق بود');

    flaky.failWith = null;
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    await settle(fixture);

    expect(fixture.nativeElement.querySelectorAll('[data-media-id]').length).toBe(2);
  });
});
