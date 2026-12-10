import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import { OFFLINE_MESSAGE } from '@shared/utils/connectivity';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { HomeLayout, HomeLayoutInput, HomeSection } from '../models/home-section.model';
import type { PanelMessage, PreviewMessage } from '../preview-bridge/preview-bridge';
import { PreviewBridgeService } from '../preview-bridge/preview-bridge';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionList } from './home-section-list';

const SLIDER: HomeSection = {
  id: '1',
  type: 'slider',
  title: null,
  isVisible: true,
  order: 1,
  config: null,
};

const FEATURES: HomeSection = {
  id: '2',
  type: 'features',
  title: null,
  isVisible: true,
  order: 2,
  config: null,
};

const NEWEST: HomeSection = {
  id: '3',
  type: 'newest',
  title: null,
  isVisible: true,
  order: 3,
  config: null,
};

const CUSTOM: HomeSection = {
  id: 'c1',
  type: 'product-carousel',
  title: 'پیشنهادهای ویژه',
  isVisible: true,
  order: 4,
  config: { source: 'category', categoryId: 'cat-1', count: 8 },
};

const DEFAULT_SECTIONS: readonly HomeSection[] = [SLIDER, FEATURES, NEWEST];
const SECTIONS: readonly HomeSection[] = [...DEFAULT_SECTIONS, CUSTOM];

class HomeLayoutServiceStub {
  rows: readonly HomeSection[] = SECTIONS;

  hang = false;

  failWith: string | null = null;

  saveCalls: HomeLayoutInput[] = [];

  saveError: unknown = null;

  resetCalls = 0;

  resetError: unknown = null;

  get(): Observable<HomeLayout> {
    if (this.hang) {
      return NEVER;
    }

    return this.failWith === null
      ? of({ sections: this.rows })
      : throwError(() => new Error(this.failWith ?? 'failed'));
  }

  save(input: HomeLayoutInput): Observable<HomeLayout> {
    this.saveCalls.push(input);

    if (this.saveError !== null) {
      return throwError(() => this.saveError);
    }

    this.rows = input.sections.map((row, index) => ({
      id: row.id ?? `new-${index}`,
      type: row.type,
      title: row.title,
      isVisible: row.isVisible,
      order: index + 1,
      config: row.config,
    }));

    return of({ sections: this.rows });
  }

  reset(): Observable<HomeLayout> {
    this.resetCalls++;

    if (this.resetError !== null) {
      return throwError(() => this.resetError);
    }

    this.rows = DEFAULT_SECTIONS;

    return of({ sections: this.rows });
  }
}

class PreviewBridgeStub {
  readonly incoming = signal<PreviewMessage | null>(null);

  readonly connected = signal(false);

  readonly sent: PanelMessage[] = [];

  send(message: PanelMessage): void {
    this.sent.push(message);
  }
}

describe('HomeSectionList (BO-L23..L33)', () => {
  let fixture: ComponentFixture<HomeSectionList>;
  let component: HomeSectionList;
  let service: HomeLayoutServiceStub;
  let bridge: PreviewBridgeStub;
  let toast: {
    success: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let preview: { refresh: ReturnType<typeof vi.fn> };
  let permissions: WritableSignal<readonly string[]>;

  beforeEach(async () => {
    service = new HomeLayoutServiceStub();
    bridge = new PreviewBridgeStub();
    toast = { success: vi.fn(), info: vi.fn(), warning: vi.fn() };
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    preview = { refresh: vi.fn() };
    permissions = signal<readonly string[]>(['content.view', 'content.manage']);

    await TestBed.configureTestingModule({
      imports: [HomeSectionList],
      providers: [
        { provide: HomeLayoutService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
        { provide: PreviewRefreshService, useValue: preview },
        { provide: PreviewBridgeService, useValue: bridge },
        { provide: PERMISSIONS, useValue: permissions },
        {
          provide: SectionLookupService,
          useValue: {
            categories: () => of([]),
            brands: () => of([]),
            activeCollections: () => of([{ id: 'col1', name: 'ویژه', type: 'manual' }]),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    vi.restoreAllMocks();
  });

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function mount(): Promise<void> {
    fixture = TestBed.createComponent(HomeSectionList);
    component = fixture.componentInstance;
    await settle();
  }

  it('renders the rows, the count and the custom badge', async () => {
    await mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('[data-section-type]').length).toBe(4);
    expect(element.textContent).toContain('اسلایدر');
    expect(element.textContent).toContain('نوار خدمات');
    expect(element.textContent).toContain('کاروسل محصول');
    expect(element.textContent).toContain('سفارشی');
    expect(element.textContent).toContain('۴ سکشن');
    expect(element.textContent).toContain('۰ مخفی');
  });

  it('shows the loading skeleton while the request is pending', () => {
    service.hang = true;
    fixture = TestBed.createComponent(HomeSectionList);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();
    expect(component.sections()).toEqual([]);
  });

  it('shows the error state and recovers through retry', async () => {
    service.failWith = 'offline';
    await mount();

    expect(fixture.nativeElement.textContent).toContain('دریافت چیدمان صفحه اصلی ناموفق بود');

    service.failWith = null;
    const retry = fixture.nativeElement.querySelector(
      'app-error-state button',
    ) as HTMLButtonElement;

    retry.click();
    await settle();

    expect(fixture.nativeElement.querySelectorAll('[data-section-type]').length).toBe(4);
  });

  it('shows the empty state when the server returns no rows', async () => {
    service.rows = [];
    await mount();

    expect(fixture.nativeElement.textContent).toContain('سکشنی برای صفحهٔ اصلی پیدا نشد');
    expect(fixture.nativeElement.textContent).toContain('بازگردانی پیش‌فرض');
  });

  it('toggles locally and sends the whole layout only on save', async () => {
    await mount();
    const first = component.sections()[0];

    component.setVisible(first, false);
    fixture.detectChanges();

    expect(component.dirty()).toBe(true);
    expect(service.saveCalls).toHaveLength(0);

    (fixture.nativeElement.querySelector('[data-save-layout]') as HTMLButtonElement).click();
    await settle();

    expect(service.saveCalls).toHaveLength(1);

    const payload = service.saveCalls[0].sections;
    expect(payload[0].isVisible).toBe(false);
    expect(payload[0].title).toBeNull();
    expect(payload[0].config).toBeNull();
    expect(preview.refresh).toHaveBeenCalledTimes(1);
    expect(component.dirty()).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('چیدمان صفحه اصلی ذخیره شد.');
  });

  it('moves with the up/down buttons and sends the new order', async () => {
    await mount();

    component.move(0, 1);
    expect(component.sections().map((row) => row.id)).toEqual(['2', '1', '3', 'c1']);

    component.move(2, -1);
    expect(component.sections().map((row) => row.id)).toEqual(['2', '3', '1', 'c1']);

    component.save();
    await settle();

    expect(service.saveCalls[0].sections.map((row) => row.id)).toEqual(['2', '3', '1', 'c1']);
  });

  it('drops a row and keeps the array immutable', async () => {
    await mount();
    const before = component.sections();

    component.drop({ previousIndex: 3, currentIndex: 0 } as never);

    expect(component.sections().map((row) => row.id)).toEqual(['c1', '1', '2', '3']);
    expect(before.map((row) => row.id)).toEqual(['1', '2', '3', 'c1']);
  });

  it('removes only a custom row, and only after confirmation', async () => {
    await mount();

    await component.remove(SLIDER);
    expect(confirm.confirm).not.toHaveBeenCalled();
    expect(component.sections()).toHaveLength(4);

    confirm.confirm.mockResolvedValue(false);
    await component.remove(CUSTOM);
    expect(component.sections()).toHaveLength(4);

    confirm.confirm.mockResolvedValue(true);
    await component.remove(CUSTOM);

    expect(component.sections().map((row) => row.id)).toEqual(['1', '2', '3']);
    expect(component.dirty()).toBe(true);
    expect(toast.info).toHaveBeenCalled();
  });

  it('resets the layout after confirmation and refreshes the preview', async () => {
    await mount();
    component.setVisible(component.sections()[0], false);

    await component.reset();

    expect(confirm.confirm).toHaveBeenCalledTimes(1);
    expect(service.resetCalls).toBe(1);
    expect(component.sections().map((row) => row.id)).toEqual(['1', '2', '3']);
    expect(component.dirty()).toBe(false);
    expect(preview.refresh).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('چیدمان به حالت پیش‌فرض برگشت.');
  });

  it('keeps the edits and shows the first field message on a 422', async () => {
    service.saveError = new ApiError('VALIDATION', 'چیدمان معتبر نیست.', 422, {
      'sections[0].title': ['عنوان کاروسل باید بین ۱ تا ۶۰ کاراکتر باشد.'],
    });
    await mount();

    component.setVisible(component.sections()[0], false);
    component.save();
    await settle();

    expect(component.saveError()).toBe('عنوان کاروسل باید بین ۱ تا ۶۰ کاراکتر باشد.');
    expect(component.dirty()).toBe(true);
    expect(preview.refresh).not.toHaveBeenCalled();
  });

  it('refuses to save while offline and keeps the edits', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await mount();

    component.setVisible(component.sections()[0], false);
    component.save();
    await settle();

    expect(toast.warning).toHaveBeenCalledWith(OFFLINE_MESSAGE);
    expect(service.saveCalls).toHaveLength(0);
    expect(component.dirty()).toBe(true);
  });

  it('is read-only without content.manage', async () => {
    permissions.set([]);
    await mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('p-toggleswitch')).toBeNull();
    expect(element.querySelector('[data-save-layout]')).toBeNull();
    expect(element.textContent).toContain('content.manage');
    expect(element.querySelectorAll('[data-section-type]').length).toBe(4);
  });

  it('tracks unsaved changes for the route guard', async () => {
    await mount();

    expect(component.hasUnsavedChanges()).toBe(false);

    component.setVisible(component.sections()[0], false);

    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('offers edit, copy and delete only on a custom carousel', async () => {
    await mount();
    const labels = component.rowMenu(CUSTOM, 3).map((item) => item.label);

    expect(labels).toContain('ویرایش');
    expect(labels).toContain('کپی');
    expect(labels).toContain('حذف');
    expect(component.rowMenu(SLIDER, 0).map((item) => item.label)).not.toContain('ویرایش');
  });

  it('opens the create dialog and appends the emitted carousel', async () => {
    await mount();
    (fixture.nativeElement.querySelector('[data-add-section]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.dialogOpen()).toBe(true);
    expect(component.editing()).toBeNull();

    const added: HomeSection = {
      id: 'new-99',
      type: 'product-carousel',
      title: 'تازه',
      isVisible: true,
      order: 0,
      config: { source: 'newest', count: 8 },
    };

    component.onSectionSaved(added);
    fixture.detectChanges();

    expect(component.sections().at(-1)?.title).toBe('تازه');
    expect(component.sections().at(-1)?.order).toBe(5);
    expect(component.dialogOpen()).toBe(false);
    expect(component.dirty()).toBe(true);

    component.save();
    await settle();

    expect(service.saveCalls[0].sections.at(-1)?.id).toBeNull();
  });

  it('opens the edit dialog for a custom row only and replaces it', async () => {
    await mount();

    component.openEdit(SLIDER);
    expect(component.dialogOpen()).toBe(false);

    component.openEdit(CUSTOM);
    fixture.detectChanges();
    expect(component.editing()?.id).toBe(CUSTOM.id);

    component.onSectionSaved({ ...CUSTOM, title: 'عنوان تازه' });
    fixture.detectChanges();

    expect(component.sections().find((row) => row.id === CUSTOM.id)?.title).toBe('عنوان تازه');
    expect(component.dialogOpen()).toBe(false);
  });

  it('duplicates a custom carousel locally', async () => {
    await mount();

    component.duplicate(CUSTOM);
    fixture.detectChanges();

    expect(component.sections()).toHaveLength(5);

    const copy = component.sections().at(-1) as HomeSection;
    expect(copy.id.startsWith('new-')).toBe(true);
    expect(copy.title).toContain('(کپی)');
    expect(copy.config).toEqual(CUSTOM.config);
    expect(component.dirty()).toBe(true);
  });

  it('selects a row here and asks the frame to highlight it', async () => {
    await mount();

    component.selectRow(SECTIONS[1]);

    expect(component.selectedId()).toBe('2');
    expect(bridge.sent).toContainEqual({ type: 'select', id: '2' });
  });

  it('adopts a selection made inside the frame', async () => {
    await mount();

    bridge.incoming.set({ type: 'select', id: '3' });
    fixture.detectChanges();

    expect(component.selectedId()).toBe('3');
    expect(bridge.incoming()).toBeNull();
  });

  it('applies a reorder message only when the ids describe the rows', async () => {
    await mount();

    bridge.incoming.set({ type: 'reorder', ids: ['3', '1', '2', 'c1'] });
    fixture.detectChanges();

    expect(component.sections().map((row) => row.id)).toEqual(['3', '1', '2', 'c1']);
    expect(component.dirty()).toBe(true);

    bridge.incoming.set({ type: 'reorder', ids: ['3', '1'] });
    fixture.detectChanges();

    expect(component.sections().map((row) => row.id)).toEqual(['3', '1', '2', 'c1']);
  });

  it('takes an inline title from the frame and clears it when empty', async () => {
    await mount();

    bridge.incoming.set({ type: 'title', id: '1', title: '  تازه  ' });
    fixture.detectChanges();

    expect(component.sections().find((row) => row.id === '1')?.title).toBe('تازه');

    bridge.incoming.set({ type: 'title', id: '1', title: '   ' });
    fixture.detectChanges();

    expect(component.sections().find((row) => row.id === '1')?.title).toBeNull();
  });

  it('ignores draft changes from the frame without content.manage', async () => {
    permissions.set(['content.view']);
    await mount();

    bridge.incoming.set({ type: 'reorder', ids: ['3', '1', '2', 'c1'] });
    fixture.detectChanges();
    bridge.incoming.set({ type: 'title', id: '1', title: 'تازه' });
    fixture.detectChanges();

    expect(component.sections().map((row) => row.id)).toEqual(['1', '2', '3', 'c1']);
    expect(component.sections()[0].title).toBeNull();
  });

  it('warns once when the frame blocks a navigation', async () => {
    await mount();

    bridge.incoming.set({ type: 'navigate-blocked', url: 'https://site.test/products' });
    fixture.detectChanges();
    bridge.incoming.set({ type: 'navigate-blocked', url: 'https://site.test/blog' });
    fixture.detectChanges();

    expect(toast.info).toHaveBeenCalledTimes(1);
  });

  it('renders one title input per row with the row’s own limit', async () => {
    await mount();
    const element = fixture.nativeElement as HTMLElement;
    const inputs = element.querySelectorAll<HTMLInputElement>('[data-title-section]');

    expect(inputs.length).toBe(4);
    expect(inputs[0].maxLength).toBe(80);
    expect(inputs[3].maxLength).toBe(60);
    expect(inputs[3].value).toBe('پیشنهادهای ویژه');
  });

  it('commits a fixed title, trims it and marks the layout dirty', async () => {
    await mount();
    const input = fixture.nativeElement.querySelector(
      '[data-title-section="1"]',
    ) as HTMLInputElement;

    input.value = '  تازه‌ترین‌ها  ';
    input.dispatchEvent(new Event('change'));

    expect(component.sections()[0].title).toBe('تازه‌ترین‌ها');
    expect(component.dirty()).toBe(true);

    component.save();
    await settle();

    expect(service.saveCalls[0].sections[0].title).toBe('تازه‌ترین‌ها');
  });

  it('clears a fixed title to the default and keeps a custom title non-empty', async () => {
    await mount();
    const fixed = fixture.nativeElement.querySelector(
      '[data-title-section="1"]',
    ) as HTMLInputElement;
    const custom = fixture.nativeElement.querySelector(
      '[data-title-section="c1"]',
    ) as HTMLInputElement;

    fixed.value = '   ';
    fixed.dispatchEvent(new Event('change'));

    expect(component.sections()[0].title).toBeNull();

    custom.value = '   ';
    custom.dispatchEvent(new Event('change'));

    expect(component.sections().find((row) => row.id === 'c1')?.title).toBe('پیشنهادهای ویژه');
    expect(custom.value).toBe('پیشنهادهای ویژه');
  });

  it('sends a title edited inside the frame into the draft and echoes it back', async () => {
    await mount();

    bridge.incoming.set({ type: 'title', id: '1', title: '  عنوان تازه  ' });
    fixture.detectChanges();

    expect(component.sections()[0].title).toBe('عنوان تازه');
    expect(bridge.sent).toContainEqual({ type: 'title', id: '1', title: 'عنوان تازه' });
  });

  it('offers a collection only on the four fixed product sections', async () => {
    await mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-collection-section="3"]')).not.toBeNull();
    expect(element.querySelector('[data-collection-section="1"]')).toBeNull();
    expect(element.querySelector('[data-collection-section="2"]')).toBeNull();
    expect(element.querySelector('[data-collection-section="c1"]')).toBeNull();
    expect(component.collectionOptions()[0]).toEqual({ label: 'پیش‌فرض', value: null });
  });

  it('saves a fixed section’s collection in its config and clears it again', async () => {
    await mount();
    const newest = component.sections().find((row) => row.id === '3') as HomeSection;

    component.setCollection(newest, 'col1');
    fixture.detectChanges();

    expect(component.dirty()).toBe(true);

    component.save();
    await settle();

    expect(service.saveCalls[0].sections.find((row) => row.id === '3')?.config).toEqual({
      collectionId: 'col1',
    });

    const withCollection = component.sections().find((row) => row.id === '3') as HomeSection;
    component.setCollection(withCollection, null);
    component.save();
    await settle();

    expect(service.saveCalls[1].sections.find((row) => row.id === '3')?.config).toBeNull();
  });
});
