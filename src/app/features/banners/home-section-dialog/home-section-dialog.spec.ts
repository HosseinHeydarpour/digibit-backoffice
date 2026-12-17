import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { HomeSection } from '../models/home-section.model';
import type {
  BrandLookupRow,
  CategoryLookupRow,
  CollectionLookupRow,
} from '../models/section-lookup.model';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionDialog } from './home-section-dialog';

const CATEGORIES: readonly CategoryLookupRow[] = [
  { id: '1', name: 'لوازم برقی' },
  { id: '2', name: 'صوتی', parentId: '1' },
];

const BRANDS: readonly BrandLookupRow[] = [
  { id: 'b1', name: 'سونی' },
  { id: 'b2', name: 'قدیمی', isActive: false },
];

const COLLECTIONS: readonly CollectionLookupRow[] = [
  { id: 'col1', name: 'پیشنهادهای ویژه', type: 'manual' },
  { id: 'col2', name: 'محبوب‌ها', type: 'automatic' },
];

const EDIT_SECTION: HomeSection = {
  id: 'c1',
  type: 'product-carousel',
  title: 'پیشنهادهای ویژه',
  subtitle: null,
  isVisible: false,
  order: 4,
  config: { source: 'category', categoryId: '2', count: 6 },
};

class LookupStub {
  categoryRows: readonly CategoryLookupRow[] = CATEGORIES;

  brandRows: readonly BrandLookupRow[] = BRANDS;

  categoryError = false;

  brandError = false;

  categoryCalls = 0;

  brandCalls = 0;

  categoryHang = false;

  collectionError = false;

  activeCollections(): Observable<readonly CollectionLookupRow[]> {
    return this.collectionError
      ? throwError(() => new Error('collections failed'))
      : of(COLLECTIONS);
  }

  categories(): Observable<CategoryLookupRow[]> {
    this.categoryCalls++;

    if (this.categoryHang) {
      return NEVER;
    }

    return this.categoryError
      ? throwError(() => new Error('categories failed'))
      : of([...this.categoryRows]);
  }

  brands(): Observable<BrandLookupRow[]> {
    this.brandCalls++;

    return this.brandError ? throwError(() => new Error('brands failed')) : of([...this.brandRows]);
  }
}

describe('HomeSectionDialog (BO-L35)', () => {
  let fixture: ComponentFixture<HomeSectionDialog>;
  let component: HomeSectionDialog;
  let lookup: LookupStub;

  beforeEach(async () => {
    lookup = new LookupStub();

    await TestBed.configureTestingModule({
      imports: [HomeSectionDialog],
      providers: [{ provide: SectionLookupService, useValue: lookup }],
    }).compileComponents();
  });

  afterEach(() => fixture?.destroy());

  function mount(section: HomeSection | null = null): void {
    fixture = TestBed.createComponent(HomeSectionDialog);
    component = fixture.componentInstance;

    if (section !== null) {
      fixture.componentRef.setInput('section', section);
    }

    fixture.detectChanges();
  }

  it('starts a new carousel on «newest» with eight products', () => {
    mount();

    expect(component.form.getRawValue()).toEqual({
      title: '',
      collectionId: null,
      source: 'newest',
      categoryId: null,
      brandId: null,
      count: 8,
    });
    expect(component.categories().map((option) => option.label)).toEqual(
      expect.arrayContaining(['لوازم برقی', 'لوازم برقی / صوتی']),
    );
    expect(component.brands()).toEqual([{ label: 'سونی', value: 'b1' }]);
  });

  it('refuses an empty title and emits nothing', () => {
    mount();
    const saved = vi.fn();

    component.saved.subscribe(saved);
    component.save();

    expect(saved).not.toHaveBeenCalled();
    expect(component.fieldError('title')).toBe('عنوان را وارد کن.');
  });

  it('emits a local carousel with a temp id and the newest source', () => {
    mount();
    const saved = vi.fn();

    component.saved.subscribe(saved);
    component.form.controls.title.setValue('  پیشنهادهای تازه  ');
    component.form.controls.count.setValue(10);
    component.save();

    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.calls[0][0]).toMatchObject({
      type: 'product-carousel',
      title: 'پیشنهادهای تازه',
      subtitle: null,
      isVisible: true,
      config: { source: 'newest', categoryId: null, brandId: null, count: 10 },
    });
    expect(saved.mock.calls[0][0].id.startsWith('new-')).toBe(true);
  });

  it('requires a category only when the category source is selected', () => {
    mount();
    const saved = vi.fn();

    component.saved.subscribe(saved);
    component.form.controls.title.setValue('پیشنهادهای تازه');
    component.form.controls.source.setValue('category');
    component.onSourceChange('category');
    fixture.detectChanges();

    component.save();
    expect(saved).not.toHaveBeenCalled();
    expect(component.fieldError('categoryId')).toBe('دستهٔ منبع را انتخاب کن.');

    component.form.controls.categoryId.setValue('2');
    component.save();

    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.calls[0][0].config).toMatchObject({
      source: 'category',
      categoryId: '2',
      brandId: null,
    });
  });

  it('requires a brand only when the brand source is selected', () => {
    mount();
    const saved = vi.fn();

    component.saved.subscribe(saved);
    component.form.controls.title.setValue('پیشنهادهای تازه');
    component.form.controls.source.setValue('brand');
    component.onSourceChange('brand');
    fixture.detectChanges();

    component.save();
    expect(saved).not.toHaveBeenCalled();

    component.form.controls.brandId.setValue('b1');
    component.save();

    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.calls[0][0].config).toMatchObject({
      source: 'brand',
      brandId: 'b1',
      categoryId: null,
    });
  });

  it('hydrates an existing carousel and keeps its id and visibility', () => {
    mount(EDIT_SECTION);
    const saved = vi.fn();

    component.saved.subscribe(saved);
    component.save();

    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.calls[0][0]).toMatchObject({
      id: 'c1',
      type: 'product-carousel',
      title: 'پیشنهادهای ویژه',
      subtitle: null,
      isVisible: false,
      order: 4,
      config: { source: 'category', categoryId: '2', count: 6 },
    });
  });

  it('lists the active collections with their kind', () => {
    mount();

    expect(component.collectionOptions.map((option) => option.label)).toEqual([
      'بدون کالکشن — منبع پیش‌فرض',
      'پیشنهادهای ویژه (دستی)',
      'محبوب‌ها (خودکار)',
    ]);
  });

  it('draws from a collection and ignores the manual source fields', () => {
    mount();
    const saved = vi.fn();

    component.saved.subscribe(saved);
    component.form.controls.title.setValue('از کالکشن');
    component.form.controls.source.setValue('category');
    component.form.controls.collectionId.setValue('col1');
    component.onCollectionChange('col1');
    component.save();

    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.calls[0][0].config).toMatchObject({
      source: 'newest',
      categoryId: null,
      brandId: null,
      collectionId: 'col1',
      count: 8,
    });
  });

  it('shows a lookup failure and recovers through retry', () => {
    lookup.categoryError = true;
    mount();

    expect(component.categoriesError()).toBe(true);
    expect(component.categoriesLoading()).toBe(false);

    lookup.categoryError = false;
    component.loadCategories();

    expect(component.categoriesError()).toBe(false);
    expect(component.categories()).toHaveLength(2);
    expect(lookup.categoryCalls).toBe(2);
  });

  it('shows a loading state until a slow lookup answers', () => {
    lookup.categoryHang = true;
    mount();

    expect(component.categoriesLoading()).toBe(true);
    expect(component.categories()).toEqual([]);
  });

  it('emits cancelled without touching the form', () => {
    mount();
    const cancelled = vi.fn();

    component.cancelled.subscribe(cancelled);
    component.cancel();

    expect(cancelled).toHaveBeenCalledTimes(1);
  });
});
