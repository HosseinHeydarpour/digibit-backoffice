import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { Observable, of, throwError } from 'rxjs';

import { HomeLayoutStore } from '../home-layout.store';
import type { HomeSection } from '../models/home-section.model';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionSettings } from './home-section-settings';

const SLIDER: HomeSection = {
  id: '1',
  type: 'slider',
  title: null,
  subtitle: null,
  isVisible: true,
  order: 1,
  config: null,
};

const NEWEST: HomeSection = {
  id: '2',
  type: 'newest',
  title: null,
  subtitle: null,
  isVisible: true,
  order: 2,
  config: null,
};

const CUSTOM: HomeSection = {
  id: 'c1',
  type: 'product-carousel',
  title: 'ویژه',
  subtitle: null,
  isVisible: true,
  order: 3,
  config: { source: 'category', categoryId: 'cat-1', count: 8 },
};

class LayoutStub {
  rows: readonly HomeSection[] = [SLIDER];

  get(): Observable<{ sections: readonly HomeSection[] }> {
    return of({ sections: this.rows });
  }

  save(input: { sections: readonly unknown[] }) {
    return of({ sections: input.sections as HomeSection[] });
  }

  reset() {
    return of({ sections: this.rows });
  }
}

class LookupStub {
  categoriesError = false;

  brandsError = false;

  collectionsError = false;

  categories() {
    return this.categoriesError
      ? throwError(() => new Error('categories'))
      : of([{ id: 'cat-1', name: 'لوازم برقی' }]);
  }

  brands() {
    return this.brandsError
      ? throwError(() => new Error('brands'))
      : of([{ id: 'brand-1', name: 'سونی' }]);
  }

  activeCollections() {
    return this.collectionsError
      ? throwError(() => new Error('collections'))
      : of([{ id: 'col-1', name: 'ویژه', type: 'manual' as const }]);
  }
}

describe('HomeSectionSettings (BO-SS-01..07)', () => {
  let fixture: ComponentFixture<HomeSectionSettings>;
  let component: HomeSectionSettings;
  let layout: LayoutStub;
  let lookup: LookupStub;
  let store: HomeLayoutStore;
  let confirm: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    layout = new LayoutStub();
    lookup = new LookupStub();
    confirm = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [HomeSectionSettings],
      providers: [
        HomeLayoutStore,
        { provide: HomeLayoutService, useValue: layout },
        { provide: PreviewRefreshService, useValue: { refresh: vi.fn() } },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: confirm },
        { provide: SectionLookupService, useValue: lookup },
      ],
    }).compileComponents();

    store = TestBed.inject(HomeLayoutStore);
  });

  afterEach(() => fixture?.destroy());

  function mount(rows: readonly HomeSection[] = [SLIDER], editable = true): void {
    layout.rows = rows;
    store.load();
    fixture = TestBed.createComponent(HomeSectionSettings);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('section', store.sections()[0]);
    fixture.componentRef.setInput('editable', editable);
    fixture.detectChanges();
  }

  it('shows title and visibility for a fixed section, without carousel fields', () => {
    mount([NEWEST]);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-settings-title]')).not.toBeNull();
    expect(element.querySelector('[data-settings-subtitle]')).not.toBeNull();
    expect(element.querySelector('[data-settings-visible]')).not.toBeNull();
    expect(element.querySelector('[data-settings-source]')).toBeNull();
    expect(element.querySelector('[data-manage-slides]')).toBeNull();
  });

  it('shows «مدیریت اسلایدها» only for the slider', () => {
    mount([SLIDER]);
    expect(fixture.nativeElement.querySelector('[data-manage-slides]')).not.toBeNull();
    fixture.destroy();

    mount([NEWEST]);
    expect(fixture.nativeElement.querySelector('[data-manage-slides]')).toBeNull();
  });

  it('writes the title into the store and marks it dirty', () => {
    mount();

    component.onTitle('تیتر تازه');

    expect(store.sections()[0].title).toBe('تیتر تازه');
    expect(store.dirty()).toBe(true);
  });

  it('writes the subtitle into the store, clears it and marks it dirty', () => {
    mount();
    component.onSubtitle('زیرتیتر تازه');

    expect(store.sections()[0].subtitle).toBe('زیرتیتر تازه');
    expect(store.dirty()).toBe(true);

    component.onSubtitle('   ');
    expect(store.sections()[0].subtitle).toBeNull();
  });

  it('keeps an empty fixed title as null and an empty custom title invalid', () => {
    mount();
    component.onTitle('   ');
    expect(store.sections()[0].title).toBeNull();
    expect(store.valid()).toBe(true);

    fixture.destroy();
    mount([CUSTOM]);
    component.onTitle('   ');
    fixture.componentRef.setInput('section', store.sections()[0]);
    fixture.detectChanges();

    expect(store.valid()).toBe(false);
    expect(component.titleError()).toBe('عنوان کاروسل الزامی است.');
    expect(store.canSave()).toBe(false);
  });

  it('flips visibility in the store', () => {
    mount();

    component.onVisible(false);

    expect(store.sections()[0].isVisible).toBe(false);
    expect(store.dirty()).toBe(true);
  });

  it('updates a custom source, resets the dependant id and controls count', () => {
    mount([CUSTOM]);

    component.onSource('brand');
    expect(store.sections()[0].config).toMatchObject({
      source: 'brand',
      categoryId: null,
    });

    component.onBrand('brand-1');
    expect(store.sections()[0].config?.brandId).toBe('brand-1');

    component.onCount(2);
    expect(store.valid()).toBe(false);

    component.onCount(10);
    expect(store.valid()).toBe(true);
  });

  it('points a fixed product section at a collection and clears it', () => {
    mount([NEWEST]);

    component.onCollection('col-1');
    expect(store.sections()[0].config).toMatchObject({ collectionId: 'col-1' });

    component.onCollection(null);
    expect(store.sections()[0].config).toBeNull();
  });

  it('keeps the panel open and offers retry when a lookup fails', () => {
    lookup.categoriesError = true;
    lookup.brandsError = true;
    lookup.collectionsError = true;
    mount([CUSTOM]);

    expect(fixture.nativeElement.textContent).toContain('دریافت نشد');
    expect(component.lookupsFailed()).toBe(true);

    lookup.categoriesError = false;
    lookup.brandsError = false;
    lookup.collectionsError = false;
    component.loadLookups();

    expect(component.lookupsFailed()).toBe(false);
  });

  it('deletes a custom carousel only after confirmation', async () => {
    mount([CUSTOM]);
    const back = vi.fn();
    component.back.subscribe(back);

    confirm.confirm.mockResolvedValue(false);
    await component.remove();
    expect(store.sections()).toHaveLength(1);

    confirm.confirm.mockResolvedValue(true);
    await component.remove();

    expect(store.sections()).toHaveLength(0);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('never writes when read-only', () => {
    mount([SLIDER], false);
    const input = fixture.nativeElement.querySelector('[data-settings-title]') as HTMLInputElement;
    const visible = fixture.nativeElement.querySelector(
      '#section-settings-visible',
    ) as HTMLInputElement;

    expect(component.editable()).toBe(false);
    expect(input.disabled).toBe(true);
    expect(visible.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-settings-delete]')).toBeNull();
  });
});
