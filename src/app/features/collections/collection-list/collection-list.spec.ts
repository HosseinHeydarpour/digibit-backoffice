import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { Collection, CollectionListItem } from '../models/collection.model';
import { CollectionLookupService } from '../services/collection-lookup.service';
import { CollectionsService } from '../services/collections.service';

import { CollectionList } from './collection-list';

const MANUAL: CollectionListItem = {
  id: 'c1',
  name: 'پیشنهادهای ویژه',
  slug: 'special',
  type: 'manual',
  match: 'all',
  sort: 'manual',
  isActive: true,
  productCount: 6,
  updatedAt: 1,
};

const AUTOMATIC: CollectionListItem = {
  ...MANUAL,
  id: 'c2',
  name: 'محبوب‌ها',
  slug: 'popular',
  type: 'automatic',
  sort: 'newest',
  isActive: false,
  productCount: 12,
};

const DETAIL: Collection = {
  ...MANUAL,
  conditions: [],
  items: [],
  createdAt: 1,
};

class CollectionsStub {
  rows: readonly CollectionListItem[] = [MANUAL, AUTOMATIC];

  total = 2;

  hang = false;

  fail = false;

  listCalls: { query?: string; type?: string; page?: number }[] = [];

  removed: string[] = [];

  list(query: { query?: string; type?: string; page?: number } = {}) {
    this.listCalls.push(query);

    if (this.hang) {
      return NEVER;
    }

    return this.fail
      ? throwError(() => new Error('failed'))
      : of({ items: this.rows, total: this.total, page: query.page ?? 1, pageSize: 10 });
  }

  get(id: string): Observable<Collection> {
    return of({ ...DETAIL, id });
  }

  remove(id: string) {
    this.removed.push(id);
    return of(void 0);
  }

  productCatalogue() {
    return of([]);
  }

  preview() {
    return of({ count: 0, products: [] });
  }
}

class LookupStub {
  categories() {
    return of([]);
  }

  brands() {
    return of([]);
  }
}

describe('CollectionList (BO-CL-03, BO-CL-09)', () => {
  let fixture: ComponentFixture<CollectionList>;
  let component: CollectionList;
  let service: CollectionsStub;
  let toast: { success: ReturnType<typeof vi.fn> };
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let permissions: WritableSignal<readonly string[]>;

  beforeEach(async () => {
    service = new CollectionsStub();
    toast = { success: vi.fn() };
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    permissions = signal(['content.view', 'content.manage']);

    await TestBed.configureTestingModule({
      imports: [CollectionList],
      providers: [
        { provide: CollectionsService, useValue: service },
        { provide: CollectionLookupService, useValue: new LookupStub() },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
        { provide: PERMISSIONS, useValue: permissions },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    vi.useRealTimers();
  });

  async function mount(): Promise<void> {
    fixture = TestBed.createComponent(CollectionList);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows the loading block until the first answer', async () => {
    service.hang = true;
    fixture = TestBed.createComponent(CollectionList);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.rows()).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();
  });

  it('renders both types, the counts and the status pills', async () => {
    await mount();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('پیشنهادهای ویژه');
    expect(text).toContain('دستی');
    expect(text).toContain('خودکار');
    expect(text).toContain('فعال');
    expect(text).toContain('غیرفعال');
    expect(text).toContain('۶');
    expect(text).toContain('۱۲');
  });

  it('shows the error state and recovers through retry', async () => {
    service.fail = true;
    await mount();

    expect(fixture.nativeElement.textContent).toContain('دریافت کالکشن‌ها ناموفق بود');

    service.fail = false;
    const retry = fixture.nativeElement.querySelector(
      'app-error-state button',
    ) as HTMLButtonElement;
    retry.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('پیشنهادهای ویژه');
  });

  it('separates an empty shop from an empty filtered page', async () => {
    service.rows = [];
    service.total = 0;
    await mount();

    expect(fixture.nativeElement.textContent).toContain('هنوز کالکشنی ساخته نشده');

    component.onTypeChange('manual');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('کالکشنی با این فیلترها پیدا نشد');
  });

  it('debounces the search, resets to page one and clears the filters', async () => {
    await mount();
    vi.useFakeTimers();
    component.goTo(2);
    component.onSearch('ویژه');
    vi.advanceTimersByTime(300);

    expect(component.search()).toBe('ویژه');
    expect(component.page()).toBe(1);
    expect(service.listCalls.at(-1)?.query).toBe('ویژه');

    component.onTypeChange('automatic');
    expect(service.listCalls.at(-1)?.type).toBe('automatic');

    component.clearFilters();
    expect(component.search()).toBe('');
    expect(component.type()).toBe('');
  });

  it('opens the create dialog without a record', async () => {
    await mount();

    component.openCreate();
    fixture.detectChanges();

    expect(component.dialogOpen()).toBe(true);
    expect(component.editing()).toBeNull();
  });

  it('fetches the full record before editing', async () => {
    await mount();

    component.openEdit(MANUAL);
    fixture.detectChanges();

    expect(component.editing()?.id).toBe('c1');
    expect(component.dialogOpen()).toBe(true);
  });

  it('deletes after confirmation and reloads', async () => {
    await mount();
    const before = service.listCalls.length;

    await component.remove(MANUAL);

    expect(confirm.confirm).toHaveBeenCalledTimes(1);
    expect(service.removed).toEqual(['c1']);
    expect(service.listCalls.length).toBe(before + 1);
    expect(toast.success).toHaveBeenCalledWith('کالکشن حذف شد.');
  });

  it('cancels a delete without a request', async () => {
    confirm.confirm.mockResolvedValue(false);
    await mount();

    await component.remove(MANUAL);

    expect(service.removed).toEqual([]);
  });

  it('is read-only without content.manage', async () => {
    permissions.set(['content.view']);
    await mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-create-collection]')).toBeNull();
    expect(element.querySelector('[data-edit-collection]')).toBeNull();
    expect(element.querySelector('[data-delete-collection]')).toBeNull();

    component.openCreate();
    component.openEdit(MANUAL);
    await component.remove(MANUAL);

    expect(component.dialogOpen()).toBe(false);
    expect(service.removed).toEqual([]);
  });
});
