import { signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { NEVER, of, throwError } from 'rxjs';

import type { Promotion, PromotionListItem } from '../models/promotion.model';
import { PromotionsService } from '../services/promotions.service';

import { PromotionList } from './promotion-list';

const ACTIVE: PromotionListItem = {
  id: 'p1',
  name: 'جشنوارهٔ بهاره',
  kind: 'percentage',
  value: 15,
  appliesTo: 'all',
  startsAt: null,
  endsAt: null,
  isActive: true,
  collectionCount: 0,
  updatedAt: 1,
};

const EXPIRED: PromotionListItem = {
  ...ACTIVE,
  id: 'p2',
  name: 'پایان تابستان',
  kind: 'fixed',
  value: 500000,
  appliesTo: 'collections',
  collectionCount: 2,
  endsAt: Date.now() - 1000,
  overlapCount: 2,
};

const DETAIL: Promotion = {
  ...ACTIVE,
  collectionIds: [],
  createdAt: 1,
};

class PromotionsStub {
  rows: readonly PromotionListItem[] = [ACTIVE, EXPIRED];

  total = 2;

  hang = false;

  fail = false;

  overlap = {
    count: 2,
    products: [
      { id: 'pr1', name: 'هدفون', promotions: [{ id: 'p1', name: 'بهاره' }] },
      { id: 'pr2', name: 'کیبورد', promotions: [{ id: 'p1', name: 'بهاره' }] },
    ],
  };

  listCalls: { query?: string; isActive?: boolean | ''; page?: number }[] = [];

  removed: string[] = [];

  list(query: { query?: string; isActive?: boolean | ''; page?: number } = {}) {
    this.listCalls.push(query);

    if (this.hang) {
      return NEVER;
    }

    return this.fail
      ? throwError(() => new Error('failed'))
      : of({ items: this.rows, total: this.total, page: query.page ?? 1, pageSize: 10 });
  }

  get(id: string) {
    return of({ ...DETAIL, id });
  }

  remove(id: string) {
    this.removed.push(id);
    return of(void 0);
  }

  overlaps() {
    return of(this.overlap);
  }

  activeCollections() {
    return of([]);
  }
}

describe('PromotionList (BO-PR-03, BO-PR-06, BO-PR-07)', () => {
  let fixture: ComponentFixture<PromotionList>;
  let component: PromotionList;
  let service: PromotionsStub;
  let toast: { success: ReturnType<typeof vi.fn>; warning: ReturnType<typeof vi.fn> };
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let permissions: WritableSignal<readonly string[]>;

  beforeEach(async () => {
    service = new PromotionsStub();
    toast = { success: vi.fn(), warning: vi.fn() };
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    permissions = signal(['content.view', 'content.manage']);

    await TestBed.configureTestingModule({
      imports: [PromotionList],
      providers: [
        provideRouter([]),
        { provide: PromotionsService, useValue: service },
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
    fixture = TestBed.createComponent(PromotionList);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows the loading block until the first answer', async () => {
    service.hang = true;
    fixture = TestBed.createComponent(PromotionList);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.rows()).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();
  });

  it('renders the value, the scope and the derived status', async () => {
    await mount();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('جشنوارهٔ بهاره');
    expect(text).toContain('۱۵٪');
    expect(text).toContain('همهٔ محصولات');
    expect(text).toContain('در حال اجرا');
    expect(text).toContain('منقضی');
    expect(text).toContain('۵۰۰٬۰۰۰');
    expect(text).toContain('تومان');
  });

  it('shows the overlap banner with the count and a link to the products', async () => {
    await mount();
    const element = fixture.nativeElement as HTMLElement;
    const banner = element.querySelector('[data-overlap-banner]') as HTMLElement;

    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain('۲ محصول');
    expect(banner.textContent).toContain('هدفون');
    expect(banner.querySelector('a')?.getAttribute('href')).toBe('/products');
  });

  it('hides the banner when nothing overlaps', async () => {
    service.overlap = { count: 0, products: [] };
    await mount();

    expect(fixture.nativeElement.querySelector('[data-overlap-banner]')).toBeNull();
  });

  it('shows the error state and recovers through retry', async () => {
    service.fail = true;
    await mount();

    expect(fixture.nativeElement.textContent).toContain('دریافت تخفیف‌ها ناموفق بود');

    service.fail = false;
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('جشنوارهٔ بهاره');
  });

  it('debounces the search and applies the active filter at once', async () => {
    await mount();
    vi.useFakeTimers();

    component.onSearch('بهاره');
    vi.advanceTimersByTime(300);

    expect(service.listCalls.at(-1)?.query).toBe('بهاره');

    component.onActiveChange(false);
    expect(service.listCalls.at(-1)?.isActive).toBe(false);

    component.clearFilters();
    expect(component.search()).toBe('');
    expect(component.active()).toBe('');
  });

  it('fetches the full record before editing', async () => {
    await mount();

    component.openEdit(ACTIVE);
    fixture.detectChanges();

    expect(component.editing()?.id).toBe('p1');
    expect(component.dialogOpen()).toBe(true);
  });

  it('deletes after confirmation and reloads both lists', async () => {
    await mount();
    const before = service.listCalls.length;

    await component.remove(ACTIVE);

    expect(confirm.confirm).toHaveBeenCalledTimes(1);
    expect(service.removed).toEqual(['p1']);
    expect(service.listCalls.length).toBe(before + 1);
    expect(toast.success).toHaveBeenCalledWith('تخفیف حذف شد.');
  });

  it('warns about an overlap after a save without blocking it', async () => {
    await mount();

    component.onSaved({ ...DETAIL, overlapCount: 3 });

    expect(toast.success).toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith('۳ محصول زیر بیش از یک تخفیف فعال است.');
    expect(component.dialogOpen()).toBe(false);
  });

  it('is read-only without content.manage', async () => {
    permissions.set(['content.view']);
    await mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-create-promotion]')).toBeNull();
    expect(element.querySelector('[data-edit-promotion]')).toBeNull();
    expect(element.querySelector('[data-delete-promotion]')).toBeNull();

    component.openCreate();
    component.openEdit(ACTIVE);
    await component.remove(ACTIVE);

    expect(component.dialogOpen()).toBe(false);
    expect(service.removed).toEqual([]);
  });
});
