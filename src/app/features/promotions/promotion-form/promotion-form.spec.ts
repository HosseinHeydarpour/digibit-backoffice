import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApiError } from '@shared/models';
import { of, throwError } from 'rxjs';

import type { Promotion, PromotionInput } from '../models/promotion.model';
import { toEndOfDay, toStartOfDay } from '../promotion-status';
import { PromotionsService } from '../services/promotions.service';

import { PromotionForm } from './promotion-form';

const WRITTEN: Promotion = {
  id: 'p1',
  name: 'جشنوارهٔ بهاره',
  kind: 'percentage',
  value: 15,
  appliesTo: 'all',
  startsAt: null,
  endsAt: null,
  isActive: true,
  collectionIds: [],
  createdAt: 1,
  updatedAt: 1,
};

const EDIT: Promotion = {
  ...WRITTEN,
  appliesTo: 'collections',
  collectionIds: ['c1'],
  startsAt: new Date(2026, 4, 1).getTime(),
  endsAt: new Date(2026, 4, 31).getTime(),
};

class PromotionsStub {
  created: PromotionInput[] = [];

  updated: PromotionInput[] = [];

  createError: unknown = null;

  create(input: PromotionInput) {
    this.created.push(input);

    if (this.createError !== null) {
      return throwError(() => this.createError);
    }

    return of({ ...WRITTEN, ...input });
  }

  update(_id: string, input: PromotionInput) {
    this.updated.push(input);
    return of({ ...WRITTEN, ...input });
  }

  activeCollections() {
    return of([
      { id: 'c1', name: 'پیشنهادهای ویژه', type: 'manual' },
      { id: 'c2', name: 'محبوب‌ها', type: 'automatic' },
    ]);
  }
}

describe('PromotionForm (BO-PR-04, BO-PR-05)', () => {
  let fixture: ComponentFixture<PromotionForm>;
  let component: PromotionForm;
  let service: PromotionsStub;

  beforeEach(async () => {
    service = new PromotionsStub();

    await TestBed.configureTestingModule({
      imports: [PromotionForm],
      providers: [{ provide: PromotionsService, useValue: service }],
    }).compileComponents();
  });

  afterEach(() => fixture?.destroy());

  function mount(promotion: Promotion | null = null): void {
    fixture = TestBed.createComponent(PromotionForm);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('promotion', promotion);
    fixture.detectChanges();
  }

  function fillName(): void {
    component.form.controls.name.setValue('جشنوارهٔ بهاره');
    component.form.controls.name.markAsTouched();
  }

  it('creates a percentage promotion with no window and no collection', () => {
    mount();
    const saved = vi.fn();
    component.saved.subscribe(saved);
    fillName();

    component.save();

    expect(service.created).toHaveLength(1);
    expect(service.created[0]).toEqual({
      name: 'جشنوارهٔ بهاره',
      kind: 'percentage',
      value: 10,
      appliesTo: 'all',
      startsAt: null,
      endsAt: null,
      isActive: true,
      collectionIds: [],
    });
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('refuses an empty name and a percentage above 100', () => {
    mount();

    component.form.controls.value.setValue(150);
    component.save();

    expect(service.created).toHaveLength(0);
    expect(component.errorFor('name')).toBe('نام تخفیف الزامی است.');

    fillName();
    component.save();

    expect(service.created).toHaveLength(0);
    expect(component.errorFor('value')).toBe('درصد باید بین ۱ تا ۱۰۰ باشد.');
  });

  it('accepts a fixed amount larger than a hundred', () => {
    mount();
    fillName();
    component.form.controls.kind.setValue('fixed');
    component.onKindChange('fixed');
    component.form.controls.value.setValue(500000);

    component.save();

    expect(service.created[0]).toMatchObject({ kind: 'fixed', value: 500000 });
  });

  it('requires at least one collection in the collections scope', () => {
    mount();
    fillName();
    component.form.controls.appliesTo.setValue('collections');
    component.onScopeChange('collections');

    component.save();

    expect(component.collectionsError()).toBe('برای دامنهٔ «کالکشن‌ها» حداقل یک کالکشن انتخاب کن.');
    expect(service.created).toHaveLength(0);

    component.form.controls.collectionIds.setValue(['c1']);
    component.save();

    expect(service.created[0]).toMatchObject({
      appliesTo: 'collections',
      collectionIds: ['c1'],
    });
  });

  it('sends start-of-day and end-of-day so the last day is included', () => {
    mount();
    fillName();
    component.form.controls.startsAt.setValue('2026-05-01');
    component.form.controls.endsAt.setValue('2026-05-31');

    component.save();

    expect(service.created[0].startsAt).toBe(toStartOfDay('2026-05-01'));
    expect(service.created[0].endsAt).toBe(toEndOfDay('2026-05-31'));
  });

  it('refuses a window that ends before it starts', () => {
    mount();
    fillName();
    component.form.controls.startsAt.setValue('2026-06-01');
    component.form.controls.endsAt.setValue('2026-05-01');

    expect(component.dateError()).toBe('تاریخ شروع باید قبل از تاریخ پایان باشد.');

    component.save();
    expect(service.created).toHaveLength(0);
  });

  it('hydrates an existing promotion and updates it', () => {
    mount(EDIT);
    const saved = vi.fn();
    component.saved.subscribe(saved);

    expect(component.form.controls.startsAt.value).toBe('2026-05-01');
    expect(component.form.controls.endsAt.value).toBe('2026-05-31');
    expect(component.appliesTo()).toBe('collections');

    component.save();

    expect(service.updated).toHaveLength(1);
    expect(service.updated[0]).toMatchObject({
      appliesTo: 'collections',
      collectionIds: ['c1'],
      startsAt: toStartOfDay('2026-05-01'),
      endsAt: toEndOfDay('2026-05-31'),
    });
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('maps a 422 under the field and stays open', () => {
    service.createError = new ApiError('VALIDATION', 'نام تکراری است.', 422, {
      name: ['این نام قبلاً استفاده شده است.'],
      collectionIds: ['کالکشن انتخاب‌شده غیرفعال است.'],
    });
    mount();
    fillName();
    component.form.controls.appliesTo.setValue('collections');
    component.form.controls.collectionIds.setValue(['c1']);

    component.save();

    expect(component.errorFor('name')).toBe('این نام قبلاً استفاده شده است.');
    expect(component.collectionsError()).toBe('کالکشن انتخاب‌شده غیرفعال است.');
    expect(component.saving()).toBe(false);
  });

  it('writes nothing on cancel', () => {
    mount();
    const cancelled = vi.fn();
    component.cancelled.subscribe(cancelled);
    fillName();

    component.cancel();

    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(service.created).toHaveLength(0);
  });
});
