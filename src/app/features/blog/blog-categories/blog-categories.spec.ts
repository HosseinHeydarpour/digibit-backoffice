import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { Observable, of } from 'rxjs';

import type { BlogCategory } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

import { BlogCategories } from './blog-categories';

const ROWS: readonly BlogCategory[] = [
  { id: 'c1', name: 'راهنما', slug: 'guide', displayOrder: 1, isActive: true, postCount: 2 },
  { id: 'c2', name: 'اخبار', slug: 'news', displayOrder: 2, isActive: true, postCount: 0 },
];

class BlogServiceStub {
  rows: readonly BlogCategory[] = ROWS;

  created: unknown[] = [];

  updated: { id: string; order: number }[] = [];

  removed: string[] = [];

  categories(): Observable<BlogCategory[]> {
    return of([...this.rows]);
  }

  createCategory(input: unknown): Observable<BlogCategory> {
    this.created.push(input);
    return of(ROWS[0]);
  }

  updateCategory(id: string, input: { displayOrder: number }): Observable<BlogCategory> {
    this.updated.push({ id, order: input.displayOrder });
    return of(ROWS[0]);
  }

  removeCategory(id: string): Observable<void> {
    this.removed.push(id);
    return of(undefined);
  }
}

describe('BlogCategories (BO-L12)', () => {
  let fixture: ComponentFixture<BlogCategories>;
  let component: BlogCategories;
  let service: BlogServiceStub;
  let confirm: { confirm: ReturnType<typeof vi.fn> };

  async function mount(): Promise<void> {
    service = new BlogServiceStub();
    confirm = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [BlogCategories],
      providers: [
        provideRouter([]),
        { provide: BlogService, useValue: service },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: confirm },
        { provide: PERMISSIONS, useValue: signal(['blog.view', 'blog.manage']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BlogCategories);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders the categories in display order', async () => {
    await mount();
    const text = fixture.nativeElement.textContent;

    expect(text).toContain('راهنما');
    expect(text).toContain('اخبار');
    expect(component.categories().map((row) => row.id)).toEqual(['c1', 'c2']);
  });

  it('disables delete for a category that still has articles', async () => {
    await mount();
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('[aria-label^="حذف دستهٔ"]'),
    ) as HTMLButtonElement[];

    expect(buttons).toHaveLength(2);
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(false);
  });

  it('swaps two display orders when moving a row', async () => {
    await mount();

    component.move(ROWS[0], 1);

    expect(service.updated).toEqual([
      { id: 'c1', order: 2 },
      { id: 'c2', order: 1 },
    ]);
  });

  it('builds the slug from the name in the create dialog', async () => {
    await mount();
    component.openCreate();
    component.form.controls.name.setValue('دسته تست');

    expect(component.form.controls.slug.value).toBe('dsth-tst');
  });

  it('creates a category from the dialog', async () => {
    await mount();
    component.openCreate();
    component.form.setValue({
      name: 'مقالات تازه',
      slug: 'fresh',
      displayOrder: 3,
      isActive: true,
    });
    component.save();

    expect(service.created).toEqual([
      { name: 'مقالات تازه', slug: 'fresh', displayOrder: 3, isActive: true },
    ]);
  });

  it('warns when a category has no published articles', async () => {
    await mount();

    expect(fixture.nativeElement.textContent).toContain('بدون مقاله');
  });

  it('asks before changing a category slug', async () => {
    await mount();
    component.openEdit(ROWS[1]);
    component.form.controls.slug.setValue('news-new');

    await component.save();

    expect(confirm.confirm).toHaveBeenCalledTimes(1);
    expect(service.updated).toEqual([{ id: 'c2', order: 2 }]);
  });

  it('does not delete a category with articles even if called directly', async () => {
    await mount();

    await component.remove(ROWS[0]);

    expect(service.removed).toEqual([]);
  });
});
