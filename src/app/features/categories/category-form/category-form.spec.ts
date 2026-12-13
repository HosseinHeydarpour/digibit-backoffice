import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { ConfirmService } from '@core/services/confirm';
import { ApiError } from '@shared/models';
import type { Observable } from 'rxjs';
import { of, throwError } from 'rxjs';

import type { CategoryInput, CategoryNode } from '../models/category.model';
import { CategoriesService } from '../services/categories.service';

import { CategoryForm } from './category-form';

const ROOT: CategoryNode = {
  id: 'c-1',
  parentId: null,
  name: 'لوازم تحریر',
  slug: 'stationery',
  icon: 'pi pi-pen-to-square',
  image: '/assets/images/category/digitall.png',
  imageAlt: 'قفسهٔ لوازم تحریر',
  order: 1,
  isActive: true,
  description: 'دفتر و نوشت‌افزار',
  seoTitle: 'لوازم تحریر | دیجی‌بیت',
  seoDescription: 'دفتر، خودکار و نوشت‌افزار اداری با ارسال سریع.',
  productCount: 12,
  children: [],
};

const SIBLING: CategoryNode = {
  ...ROOT,
  id: 'c-2',
  name: 'حافظه و ذخیره‌سازی',
  slug: 'storage',
  order: 2,
};

class CategoriesServiceStub {
  created: CategoryInput[] = [];

  updated: { id: string; dto: CategoryInput }[] = [];

  uploads: File[] = [];

  uploadUrl = '/media/category-image.png';

  failWith: unknown = null;

  create(dto: CategoryInput): Observable<CategoryNode> {
    this.created.push(dto);

    return this.failWith ? throwError(() => this.failWith) : of({ ...ROOT, ...dto, id: 'c-new' });
  }

  update(id: string, dto: CategoryInput): Observable<CategoryNode> {
    this.updated.push({ id, dto });

    return this.failWith ? throwError(() => this.failWith) : of({ ...ROOT, ...dto });
  }

  uploadImage(file: File): Observable<string> {
    this.uploads.push(file);

    return of(this.uploadUrl);
  }
}

const createObjectURL = URL.createObjectURL;
const revokeObjectURL = URL.revokeObjectURL;

describe('CategoryForm (BO-G02)', () => {
  let fixture: ComponentFixture<CategoryForm>;
  let service: CategoriesServiceStub;
  const confirm = vi.fn().mockResolvedValue(true);

  beforeAll(() => {
    URL.createObjectURL = vi.fn(() => 'blob:category-image');
    URL.revokeObjectURL = vi.fn() as typeof URL.revokeObjectURL;
  });

  afterAll(() => {
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
  });

  beforeEach(async () => {
    service = new CategoriesServiceStub();
    confirm.mockClear();

    await TestBed.configureTestingModule({
      imports: [CategoryForm],
      providers: [
        { provide: CategoriesService, useValue: service },
        { provide: ConfirmService, useValue: { confirm } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoryForm);
    fixture.componentRef.setInput('tree', [ROOT, SIBLING]);
    fixture.detectChanges();
    fixture.componentInstance.form.controls.image.setValue('/assets/images/category/digitall.png');
  });

  function component(): CategoryForm {
    return fixture.componentInstance;
  }

  function name(value: string): void {
    component().form.controls.name.setValue(value);
    fixture.detectChanges();
  }

  it('tc 3: builds the slug from the name until it is edited by hand', () => {
    name('لوازم تحریر');
    expect(component().form.controls.slug.value).toBe('accessories-stationery');

    component().form.controls.slug.setValue('my-custom-slug');
    component().onSlugInput();
    name('حافظه');
    expect(component().form.controls.slug.value).toBe('my-custom-slug');
  });

  it('tc 1/6: creating posts the trimmed fields and reports the saved node', () => {
    const saved: CategoryNode[] = [];
    component().saved.subscribe((node) => saved.push(node));

    name('  لوازم اداری  ');
    component().form.patchValue({ slug: 'office', icon: 'pi pi-book', order: 3, isActive: false });
    component().save();
    fixture.detectChanges();

    expect(service.created).toHaveLength(1);
    expect(service.created[0]).toMatchObject({
      name: 'لوازم اداری',
      slug: 'office',
      icon: 'pi pi-book',
      image: '/assets/images/category/digitall.png',
      order: 3,
      isActive: false,
      parentId: null,
    });
    expect(saved).toHaveLength(1);
  });

  it('tc 4: a duplicate name at the same level blocks the request', () => {
    name('لوازم تحریر');
    component().form.controls.slug.setValue('stationery-2');
    component().save();
    fixture.detectChanges();

    expect(service.created).toHaveLength(0);
    expect(component().errorFor('name')).toContain('همین سطح');
  });

  it('tc 4: the same name is fine on another level (the sibling list is scoped)', () => {
    // The selected parent has no children, so the name is free there even though
    // it already exists at the root level.
    const parent = { ...ROOT, id: 'p-1', name: 'والد', children: [] };
    const other = { ...SIBLING, id: 'p-2', name: 'والد دوم', children: [] };
    fixture.componentRef.setInput('tree', [parent, other]);
    fixture.detectChanges();
    component().form.controls.parentId.setValue('p-2');
    component().onParentChange('p-2');

    name('والد');
    component().form.controls.slug.setValue('stationery-2');
    component().save();

    expect(service.created).toHaveLength(1);
    expect(service.created[0]?.parentId).toBe('p-2');
  });

  it('tc 5: a server slug error lands under the slug field and keeps the dialog', () => {
    service.failWith = new ApiError('VALIDATION', 'اطلاعات دسته معتبر نیست.', 422, {
      slug: ['این نامک قبلاً استفاده شده است.'],
    });

    name('دستهٔ تازه');
    component().save();
    fixture.detectChanges();

    expect(component().errorFor('slug')).toBe('این نامک قبلاً استفاده شده است.');
    expect(component().saving()).toBe(false);
    expect(component().saveError()).toBe('اطلاعات دسته معتبر نیست.');
  });

  it('tc 2: editing prefills the form and PUTs the same id', () => {
    fixture.componentRef.setInput('category', ROOT);
    fixture.detectChanges();

    expect(component().form.getRawValue()).toMatchObject({
      name: 'لوازم تحریر',
      slug: 'stationery',
      icon: 'pi pi-pen-to-square',
      image: '/assets/images/category/digitall.png',
      order: 1,
      description: 'دفتر و نوشت‌افزار',
    });
    expect(component().isEdit()).toBe(true);

    component().form.controls.name.setValue('لوازم تحریر و اداری');
    component().save();

    expect(service.updated).toHaveLength(1);
    expect(service.updated[0].id).toBe('c-1');
    expect(service.updated[0].dto.name).toBe('لوازم تحریر و اداری');
  });

  it('U-05: changing the slug asks before the old URL is retired', async () => {
    fixture.componentRef.setInput('category', ROOT);
    fixture.detectChanges();
    component().form.controls.slug.setValue('stationery-new');
    component().onSlugInput();

    await component().save();

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(service.updated).toHaveLength(1);
    expect(service.updated[0].dto.slug).toBe('stationery-new');
  });

  it('tc 8: cancel reports upward without saving', () => {
    let cancelled = 0;
    component().cancelled.subscribe(() => (cancelled += 1));

    name('بدون ذخیره');
    component().cancel();

    expect(cancelled).toBe(1);
    expect(service.created).toHaveLength(0);
    expect(service.updated).toHaveLength(0);
  });

  it('tc 9: the form is a single column that fits a dialog on a phone', () => {
    const grid = fixture.nativeElement.querySelector('form > div') as HTMLElement;
    expect(grid.className).toContain('grid-cols-1');
    expect(grid.className).toContain('sm:grid-cols-2');
  });
  it('BO-G03: a new category starts at the next free position, not at 1', () => {
    fixture.componentRef.setInput('defaultOrder', 9);
    fixture.detectChanges();

    expect(component().form.controls.order.value).toBe(9);
  });

  it('BO-G02: an image is required before the category can be saved', () => {
    component().form.controls.image.setValue('');
    name('دسته بدون تصویر');
    component().save();

    expect(service.created).toHaveLength(0);
    expect(component().errorFor('image')).toContain('الزامی');
  });

  it('BO-G02: the picked image uploads before the category is created', () => {
    const file = new File([new Uint8Array(4)], 'category.png', { type: 'image/png' });
    const input = fixture.nativeElement.querySelector(
      '[data-category-image-input]',
    ) as HTMLInputElement;

    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    name('دسته تصویری');
    component().form.controls.slug.setValue('image-category');
    component().save();

    expect(service.uploads).toEqual([file]);
    expect(service.created[0]?.image).toBe(service.uploadUrl);
  });

  // ─── U-08 · SEO fields ────────────────────────────────────────────────────

  it('U-08: saving trims and sends the SEO text', () => {
    name('لوازم اداری');
    component().form.patchValue({
      slug: 'office',
      seoTitle: '  لوازم اداری | دیجی‌بیت  ',
      seoDescription: '  دفتر و نوشت‌افزار اداری.  ',
    });
    component().save();

    expect(service.created[0]?.seoTitle).toBe('لوازم اداری | دیجی‌بیت');
    expect(service.created[0]?.seoDescription).toBe('دفتر و نوشت‌افزار اداری.');
  });

  it('U-08: the title counter is green to 60, amber to 70 and red past it', async () => {
    const title = component().form.controls.seoTitle;
    const counter = fixture.nativeElement.querySelector(
      '#category-seo-title-counter',
    ) as HTMLElement;
    const status = fixture.nativeElement.querySelector('#category-seo-title-status') as HTMLElement;

    title.setValue('x'.repeat(60));
    expect(component().seoTitleTone()).toBe('ok');
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(counter.getAttribute('aria-live')).toBeNull();
    expect(status.getAttribute('role')).toBe('status');
    expect(status.textContent.trim()).toBe('');

    title.setValue('x'.repeat(61));
    expect(component().seoTitleTone()).toBe('long');
    expect(title.valid).toBe(true);
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(counter.textContent).toContain('بلندتر از حد پیشنهادی');
    expect(status.textContent).toContain('از حد پیشنهادی گذشت');

    title.setValue('x'.repeat(70));
    expect(component().seoTitleTone()).toBe('long');

    title.setValue('x'.repeat(71));
    expect(component().seoTitleTone()).toBe('over');
    expect(title.hasError('maxlength')).toBe(true);
    expect(component().seoOverLimit()).toBe(true);

    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(counter.textContent).toContain('بیش از سقف');
    expect(status.textContent).toContain('از سقف گذشت؛ ذخیره مسدود است');
    expect(
      (fixture.nativeElement.querySelector('[data-save-category]') as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('U-08: an over-cap save shows the message and focuses the field', async () => {
    component().form.controls.seoTitle.setValue('x'.repeat(71));
    fixture.detectChanges();

    await component().save();
    fixture.detectChanges();

    expect(component().saveError()).toContain('سقف');
    expect(service.created).toHaveLength(0);
    expect(service.updated).toHaveLength(0);
    expect(component().errorFor('seoTitle')).toContain('۷۰');
    expect(fixture.nativeElement.textContent).toContain('حداکثر ۷۰ کاراکتر مجاز است.');
    expect(document.activeElement?.id).toBe('category-seo-title');

    const input = fixture.nativeElement.querySelector('#category-seo-title') as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')).toContain('category-seo-title-error');
  });

  it('U-08: a description-only over-cap focuses the description field', async () => {
    component().form.controls.seoTitle.setValue('');
    component().form.controls.seoDescription.setValue('x'.repeat(161));
    fixture.detectChanges();

    await component().save();
    fixture.detectChanges();

    expect(component().saveError()).toContain('سقف');
    expect(service.created).toHaveLength(0);
    expect(component().errorFor('seoDescription')).toContain('۱۶۰');
    expect(fixture.nativeElement.textContent).toContain('حداکثر ۱۶۰ کاراکتر مجاز است.');
    expect(document.activeElement?.id).toBe('category-seo-description');

    const description = fixture.nativeElement.querySelector(
      '#category-seo-description',
    ) as HTMLTextAreaElement;
    expect(description.getAttribute('aria-describedby')).toContain(
      'category-seo-description-error',
    );
  });

  it('U-08: a sane value keeps the error id out of aria-describedby', () => {
    const input = fixture.nativeElement.querySelector('#category-seo-title') as HTMLInputElement;
    const describedBy = input.getAttribute('aria-describedby') ?? '';

    expect(describedBy).toContain('category-seo-title-hint');
    expect(describedBy).toContain('category-seo-title-counter');
    expect(describedBy).not.toContain('category-seo-title-error');
  });

  it('U-08: the description is green to 155 and invalid past 160', () => {
    const description = component().form.controls.seoDescription;

    description.setValue('x'.repeat(155));
    expect(component().seoDescriptionTone()).toBe('ok');

    description.setValue('x'.repeat(156));
    expect(component().seoDescriptionTone()).toBe('long');

    description.setValue('x'.repeat(160));
    expect(component().seoDescriptionTone()).toBe('long');
    expect(description.valid).toBe(true);

    description.setValue('x'.repeat(161));
    expect(component().seoDescriptionTone()).toBe('over');
    expect(description.hasError('maxlength')).toBe(true);
  });

  it('U-08: editing prefills the saved SEO text', () => {
    fixture.componentRef.setInput('category', ROOT);
    fixture.detectChanges();

    expect(component().form.controls.seoTitle.value).toBe('لوازم تحریر | دیجی‌بیت');
    expect(component().form.controls.seoDescription.value).toBe(
      'دفتر، خودکار و نوشت‌افزار اداری با ارسال سریع.',
    );
  });

  it('U-08: a 400 carrying seoTitle lands under that field', () => {
    service.failWith = new ApiError('VALIDATION', 'عنوان سئو معتبر نیست.', 400, {
      seoTitle: ['عنوان سئو حداکثر ۷۰ کاراکتر است.'],
    });

    name('دستهٔ تازه');
    component().form.controls.seoTitle.setValue('عنوان کوتاه');
    component().save();
    fixture.detectChanges();

    expect(component().form.controls.seoTitle.hasError('maxlength')).toBe(false);
    expect(component().errorFor('seoTitle')).toBe('عنوان سئو حداکثر ۷۰ کاراکتر است.');
    expect(fixture.nativeElement.textContent).toContain('عنوان سئو حداکثر ۷۰ کاراکتر است.');
  });

  // ─── U-11 · image alt ─────────────────────────────────────────────────────

  it('U-11: saving sends the trimmed alt and an empty value clears it', () => {
    name('لوازم اداری');
    component().form.patchValue({ slug: 'office', imageAlt: '  قفسهٔ لوازم اداری  ' });
    component().save();
    expect(service.created[0]?.imageAlt).toBe('قفسهٔ لوازم اداری');

    fixture.componentRef.setInput('category', { ...ROOT, imageAlt: 'قفسه' });
    fixture.detectChanges();
    component().form.controls.imageAlt.setValue('   ');
    component().save();
    expect(service.updated[0]?.dto.imageAlt).toBe('');
  });

  it('U-11: the saved alt hydrates and drives the preview, not the name', () => {
    fixture.componentRef.setInput('category', { ...ROOT, imageAlt: 'قفسهٔ لوازم تحریر' });
    fixture.detectChanges();

    expect(component().form.controls.imageAlt.value).toBe('قفسهٔ لوازم تحریر');

    const preview = fixture.nativeElement.querySelector(
      '[data-category-image]',
    ) as HTMLImageElement;

    expect(preview.getAttribute('alt')).toBe('قفسهٔ لوازم تحریر');
  });

  it('U-11: an empty alt previews the bare category name, like the storefront', () => {
    fixture.componentRef.setInput('category', { ...ROOT, name: 'لوازم تحریر', imageAlt: null });
    fixture.detectChanges();

    const preview = fixture.nativeElement.querySelector(
      '[data-category-image]',
    ) as HTMLImageElement;

    expect(preview.getAttribute('alt')).toBe('لوازم تحریر');
  });

  it('U-11: 201 characters refuse the save and the field states the cap', () => {
    name('دستهٔ بلند');
    component().form.patchValue({ slug: 'long-alt', imageAlt: 'x'.repeat(201) });
    component().save();
    fixture.detectChanges();

    expect(service.created).toHaveLength(0);
    expect(component().errorFor('imageAlt')).toContain('۲۰۰');
    expect(
      fixture.nativeElement.querySelector('#category-image-alt').getAttribute('aria-invalid'),
    ).toBe('true');
  });
});
