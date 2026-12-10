import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApiError } from '@shared/models';
import { slugify } from '@shared/utils/slugify';
import { of, throwError } from 'rxjs';

import { createConditionGroup } from '../collection-conditions';
import type { Collection, CollectionInput } from '../models/collection.model';
import { CollectionLookupService } from '../services/collection-lookup.service';
import { CollectionsService } from '../services/collections.service';

import { CollectionDialog } from './collection-dialog';

const WRITTEN: Collection = {
  id: 'c1',
  name: 'ویژه',
  slug: 'vizhe',
  type: 'manual',
  conditions: [],
  match: 'all',
  sort: 'manual',
  isActive: true,
  productCount: 0,
  items: [],
  createdAt: 1,
  updatedAt: 1,
};

const AUTOMATIC: Collection = {
  ...WRITTEN,
  id: 'c2',
  name: 'خودکار',
  slug: 'automatic',
  type: 'automatic',
  sort: 'newest',
  conditions: [{ field: 'brand', operator: 'is', value: 'brand-1' }],
};

class CollectionsStub {
  created: CollectionInput[] = [];

  updated: CollectionInput[] = [];

  itemCalls: { id: string; productIds: readonly string[] }[] = [];

  createError: unknown = null;

  updateError: unknown = null;

  create(input: CollectionInput) {
    this.created.push(input);

    if (this.createError !== null) {
      return throwError(() => this.createError);
    }

    return of({ ...WRITTEN, name: input.name, slug: input.slug, type: input.type });
  }

  update(_id: string, input: CollectionInput) {
    this.updated.push(input);

    if (this.updateError !== null) {
      return throwError(() => this.updateError);
    }

    return of({ ...WRITTEN, ...input });
  }

  setItems(id: string, productIds: readonly string[]) {
    this.itemCalls.push({ id, productIds });
    return of(WRITTEN);
  }

  preview() {
    return of({ count: 0, products: [] });
  }

  productCatalogue() {
    return of([
      { id: 'p1', name: 'هدفون', price: 1000, status: 'published' },
      { id: 'p2', name: 'کیبورد', price: 2000, status: 'published' },
    ]);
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

describe('CollectionDialog (BO-CL-04..08)', () => {
  let fixture: ComponentFixture<CollectionDialog>;
  let component: CollectionDialog;
  let service: CollectionsStub;

  beforeEach(async () => {
    service = new CollectionsStub();

    await TestBed.configureTestingModule({
      imports: [CollectionDialog],
      providers: [
        { provide: CollectionsService, useValue: service },
        { provide: CollectionLookupService, useValue: new LookupStub() },
      ],
    }).compileComponents();
  });

  afterEach(() => fixture?.destroy());

  function mount(collection: Collection | null = null): void {
    fixture = TestBed.createComponent(CollectionDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('collection', collection);
    fixture.detectChanges();
  }

  function fillCreate(): void {
    component.form.controls.name.setValue('ویژه');
    component.form.controls.name.markAsTouched();
  }

  it('creates a manual collection and then sends its items', () => {
    mount();
    const saved = vi.fn();
    component.saved.subscribe(saved);
    fillCreate();
    component.selected.set([{ id: 'p1', name: 'هدفون', price: 1000, status: 'published' }]);

    expect(component.form.controls.slug.value).toBe(slugify('ویژه'));
    component.save();

    expect(service.created).toHaveLength(1);
    expect(service.created[0]).toMatchObject({
      name: 'ویژه',
      type: 'manual',
      sort: 'manual',
      match: 'all',
      conditions: [],
    });
    expect(service.itemCalls).toEqual([{ id: 'c1', productIds: ['p1'] }]);
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('does not create without a name', () => {
    mount();
    const saved = vi.fn();
    component.saved.subscribe(saved);

    component.save();

    expect(service.created).toHaveLength(0);
    expect(component.errorFor('name')).toBe('نام کالکشن الزامی است.');
    expect(saved).not.toHaveBeenCalled();
  });

  it('locks the type after creation and keeps the id', () => {
    mount(AUTOMATIC);

    expect(component.isEdit()).toBe(true);
    expect(component.form.controls.type.disabled).toBe(true);
    expect(component.conditions.length).toBe(1);

    component.save();

    expect(service.updated).toHaveLength(1);
    expect(service.updated[0].conditions).toEqual([
      { field: 'brand', operator: 'is', value: 'brand-1' },
    ]);
  });

  it('refuses an automatic collection without a condition', () => {
    mount();
    const saved = vi.fn();
    component.saved.subscribe(saved);
    fillCreate();
    component.form.controls.type.setValue('automatic');
    component.onTypeChange('automatic');
    fixture.detectChanges();

    component.save();

    expect(component.conditionsError()).toBe('برای کالکشن خودکار حداقل یک شرط لازم است.');
    expect(service.created).toHaveLength(0);
    expect(saved).not.toHaveBeenCalled();
  });

  it('sends a valid condition and its match', () => {
    mount();
    fillCreate();
    component.form.controls.type.setValue('automatic');
    component.onTypeChange('automatic');
    component.form.controls.match.setValue('any');
    component.conditions.push(
      createConditionGroup({ field: 'brand', operator: 'is', value: 'brand-1' }),
    );
    fixture.detectChanges();

    component.save();

    expect(service.created[0]).toMatchObject({
      type: 'automatic',
      match: 'any',
      conditions: [{ field: 'brand', operator: 'is', value: 'brand-1' }],
    });
  });

  it('maps a 422 under the field and stays open', () => {
    service.createError = new ApiError('VALIDATION', 'نام تکراری است.', 422, {
      name: ['این نام قبلاً استفاده شده است.'],
    });
    mount();
    fillCreate();

    component.save();

    expect(component.errorFor('name')).toBe('این نام قبلاً استفاده شده است.');
    expect(component.saving()).toBe(false);
  });

  it('writes nothing on cancel', () => {
    mount();
    const cancelled = vi.fn();
    component.cancelled.subscribe(cancelled);
    fillCreate();

    component.cancel();

    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(service.created).toHaveLength(0);
  });
});
