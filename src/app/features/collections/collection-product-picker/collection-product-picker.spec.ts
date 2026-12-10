import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import type { CollectionProduct } from '../models/collection.model';
import { CollectionsService } from '../services/collections.service';

import { CollectionProductPicker } from './collection-product-picker';

const CATALOGUE: readonly CollectionProduct[] = [
  { id: 'p1', name: 'هدفون', price: 1000, status: 'published' },
  { id: 'p2', name: 'کیبورد', price: 2000, status: 'published' },
  { id: 'p3', name: 'پیش‌نویس', price: 3000, status: 'draft' },
];

class CollectionsStub {
  products = CATALOGUE;

  calls = 0;

  productCatalogue() {
    this.calls++;
    return of(this.products);
  }
}

describe('CollectionProductPicker (BO-CL-05, BO-CL-06)', () => {
  let fixture: ComponentFixture<CollectionProductPicker>;
  let component: CollectionProductPicker;
  let service: CollectionsStub;

  beforeEach(async () => {
    service = new CollectionsStub();

    await TestBed.configureTestingModule({
      imports: [CollectionProductPicker],
      providers: [{ provide: CollectionsService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(CollectionProductPicker);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('offers only published products that are not selected yet', () => {
    fixture.componentRef.setInput('items', [CATALOGUE[0]]);
    fixture.detectChanges();

    expect(service.calls).toBe(1);
    expect(component.available().map((option) => option.value)).toEqual(['p2']);
  });

  it('adds one product and refuses a duplicate', () => {
    const emitted: CollectionProduct[][] = [];
    component.itemsChange.subscribe((items) => emitted.push([...items]));

    component.add('p1');
    component.add('p1');

    expect(emitted).toHaveLength(1);
    expect(emitted[0].map((item) => item.id)).toEqual(['p1']);
  });

  it('refuses to add a draft even if the API lets it through', () => {
    const emitted = vi.fn();
    component.itemsChange.subscribe(emitted);

    component.add('p3');

    expect(emitted).not.toHaveBeenCalled();
  });

  it('stops at the 100-product ceiling', () => {
    const hundred = Array.from({ length: 100 }, (_, index) => ({
      id: `p-${index}`,
      name: `محصول ${index}`,
      price: 1000,
      status: 'published',
    }));
    fixture.componentRef.setInput('items', hundred);
    fixture.detectChanges();

    const emitted = vi.fn();
    component.itemsChange.subscribe(emitted);

    expect(component.full()).toBe(true);
    component.add('p1');
    expect(emitted).not.toHaveBeenCalled();
  });

  it('removes, moves and drops into a new order', () => {
    fixture.componentRef.setInput('items', CATALOGUE.slice(0, 2));
    fixture.detectChanges();

    const emitted: CollectionProduct[][] = [];
    component.itemsChange.subscribe((items) => emitted.push([...items]));

    component.remove(CATALOGUE[0]);
    expect(emitted.at(-1)?.map((item) => item.id)).toEqual(['p2']);

    component.move(0, 1);
    expect(emitted.at(-1)?.map((item) => item.id)).toEqual(['p2', 'p1']);

    component.drop({ previousIndex: 0, currentIndex: 1 } as never);
    expect(emitted.at(-1)?.map((item) => item.id)).toEqual(['p2', 'p1']);
  });

  it('writes nothing without content.manage', () => {
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('canManage', false);
    fixture.detectChanges();

    const emitted = vi.fn();
    component.itemsChange.subscribe(emitted);

    component.add('p1');
    component.remove(CATALOGUE[0]);

    expect(emitted).not.toHaveBeenCalled();
  });
});
