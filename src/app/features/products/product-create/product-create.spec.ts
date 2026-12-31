import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { FormBuilder, FormControl } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { ConfirmService } from '@core/services/confirm';
import { RichTextEditor } from '@shared/components/rich-text-editor/rich-text-editor';
import { ApiError } from '@shared/models';
import { ConfirmationService, MessageService } from 'primeng/api';
import type { Observable } from 'rxjs';
import { of, Subject, throwError } from 'rxjs';

import type {
  CreateProductDto,
  Product,
  ProductBrandOption,
  ProductCategoryOption,
  SlugCheck,
} from '../models/product.model';
import { createImageGroup } from '../product-gallery/gallery-form';
import { ProductVariantGallery } from '../product-gallery/variant-gallery';
import { createVariantGroup } from '../product-variants/variant-form';
import { ProductsService } from '../services/products.service';

import { ProductCreate } from './product-create';

/** What the stub's `create` answers; only the id matters for the redirect. */
const CREATED: Product = {
  id: '42',
  name: 'هدفون سونی',
  slug: 'hdfon-sony',
  sku: 'SONY-WH1000-BLK',
  categoryId: '3',
  categoryName: 'لوازم برقی',
  brandId: null,
  brandName: null,
  shortDescription: '',
  description: '',
  price: 2_100_000,
  stock: 0,
  lowStockThreshold: 5,
  status: 'draft',
  images: [],
  variants: [],
  createdAt: 1_729_152_000_000,
};

/** A saved product with a variant and a gallery row, as the edit resolver hands it over. */
const EDITED: Product = {
  ...CREATED,
  id: '7',
  name: 'هدفون سونی',
  slug: 'sony-wh1000',
  seoTitle: 'هدفون سونی WH-1000XM5 | دیجی‌بیت',
  seoDescription: 'هدفون بی‌سیم با حذف نویز فعال و ۳۰ ساعت باتری.',
  purchasePrice: 1_500_000,
  stock: 4,
  lowStockThreshold: 5,
  variants: [
    {
      id: 'v-1',
      sku: 'SONY-BLK',
      attributes: { رنگ: 'مشکی' },
      price: 2_100_000,
      stock: 4,
      imageUrl: '/images/products/variant.jpg',
      imageUrls: ['/images/products/variant.jpg'],
    },
  ],
  images: [
    { id: 'img-1', url: '/images/products/1.jpg', alt: 'هدفون سونی', isPrimary: true, order: 1 },
  ],
};

const CATEGORIES: readonly ProductCategoryOption[] = [
  { id: '3', name: 'لوازم برقی', parentId: null, isActive: true },
  { id: '4', name: 'صوتی', parentId: '3', isActive: true },
  { id: '9', name: 'دستهٔ حذف‌شده', parentId: '3', isActive: false, noIndex: true },
];

const BRANDS: readonly ProductBrandOption[] = [
  { id: '5', name: 'سونی', logo: '/mock/sony.png' },
  { id: '6', name: 'ریزر', logo: null },
];

class ProductsServiceStub {
  createCalls = 0;

  createError: unknown = null;

  /** The last body the page sent, so a test can read the status it carried. */
  lastDto: CreateProductDto | null = null;

  /** Files the variant gallery uploads through `/media`. */
  readonly uploadedFiles: File[] = [];

  uploadMedia(file: File): Observable<string> {
    this.uploadedFiles.push(file);
    return of(`/media/variant-${this.uploadedFiles.length}.webp`);
  }

  updateCalls = 0;

  lastUpdateId: string | null = null;

  /** When set, `create` waits for this subject instead of answering at once. */
  pending: Subject<Product> | null = null;

  categories(): Observable<readonly ProductCategoryOption[]> {
    return of(CATEGORIES);
  }

  allCategories(): Observable<readonly ProductCategoryOption[]> {
    return of(CATEGORIES);
  }

  brands(): Observable<readonly ProductBrandOption[]> {
    return of(BRANDS);
  }

  /** The answer checkSlug gives next, and every slug it was asked about. */
  slugCheck: SlugCheck = { available: true, suggestion: 'free-slug' };

  slugChecks: string[] = [];

  /** When true the lookup fails, which the field must survive quietly (tc 13). */
  slugCheckFails = false;

  checkSlug(slug: string): Observable<SlugCheck> {
    this.slugChecks.push(slug);

    if (this.slugCheckFails) {
      return throwError(() => new Error('offline'));
    }

    return of(this.slugCheck);
  }

  create(dto: CreateProductDto): Observable<Product> {
    this.createCalls += 1;
    this.lastDto = dto;

    if (this.createError) {
      return throwError(() => this.createError);
    }

    return this.pending ?? of({ ...CREATED, name: dto.name });
  }

  update(id: string): Observable<Product> {
    this.updateCalls += 1;
    this.lastUpdateId = id;

    return of({ ...EDITED });
  }
}

describe('ProductCreate (BO-F07)', () => {
  let fixture: ComponentFixture<ProductCreate>;
  let component: ProductCreate;
  let service: ProductsServiceStub;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    service = new ProductsServiceStub();

    await TestBed.configureTestingModule({
      imports: [ProductCreate],
      providers: [
        { provide: ProductsService, useValue: service },
        provideRouter([]),
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    // Every save that succeeds navigates; the test router has no such route, so
    // the call is recorded instead of matched (an unmatched navigate throws
    // NG04002 outside the test's own stack).
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function mount(): Promise<void> {
    fixture = TestBed.createComponent(ProductCreate);
    component = fixture.componentInstance;
    await settle();
  }

  /** Fill the minimum the main tab requires, including the auto-generated slug. */
  function fillMainTab(): void {
    component.form.controls.name.setValue('هدفون سونی');
    component.form.controls.categoryId.setValue('3');
    component.form.controls.price.setValue(2_100_000);
    fixture.detectChanges();
  }

  /** Everything the POST needs: the main tab plus the required first variant. */
  function fillValidForm(): void {
    fillMainTab();
    component.form.controls.variants.push(
      createVariantGroup(new FormBuilder(), {
        basePrice: 2_100_000,
        seed: {
          sku: 'SONY-BLK',
          stock: 4,
          imageUrls: ['/images/products/variant.jpg'],
        },
      }),
    );
    fixture.detectChanges();
  }

  /** The page only exposes the save button on the last tab. */
  function goToLastTab(): void {
    component.selectTab('purchase');
    fixture.detectChanges();
  }

  it('tc 2/6: builds one central group with every tab and both FormArrays', async () => {
    await mount();

    const controls = component.form.controls;

    expect(controls.name).toBeTruthy();
    expect(controls.slug).toBeTruthy();
    expect(controls.categoryId).toBeTruthy();
    expect(controls.brandId).toBeTruthy();
    expect(controls.shortDescription).toBeTruthy();
    expect(controls.price).toBeTruthy();
    expect(controls.purchasePrice).toBeTruthy();
    expect(controls.stock).toBeTruthy();
    expect(controls.lowStockThreshold).toBeTruthy();
    expect(controls.variants).toBeTruthy();
    expect(controls.images).toBeTruthy();
    expect(component.tabs.map((tab) => tab.id)).toEqual([
      'main',
      'variants',
      'gallery',
      'inventory',
      'purchase',
    ]);
  });

  it('tc 1: renders the five tabs and switches to a valid next tab', async () => {
    await mount();
    fillMainTab();
    await settle();

    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(5);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    (fixture.nativeElement.querySelector('[data-tab="variants"]') as HTMLButtonElement).click();
    await settle();

    expect(component.activeTab()).toBe('variants');

    const panel = fixture.nativeElement.querySelector('#panel-variants') as HTMLElement;
    expect(panel.querySelector('app-product-variant-editor')).toBeTruthy();
    expect(panel.textContent).toContain('ویرایشگر واریانت');
    expect(panel.textContent).toContain('هنوز واریانتی اضافه نشده');
  });

  it('tc 4/6: an empty variants tab is invalid and its first row takes the base price', async () => {
    await mount();
    fillMainTab();
    await settle();

    component.selectTab('variants');
    await settle();

    const panel = fixture.nativeElement.querySelector('#panel-variants') as HTMLElement;

    expect(component.form.controls.variants.length).toBe(0);
    expect(component.form.controls.variants.hasError('requiredVariants')).toBe(true);

    (panel.querySelector('app-empty-state button') as HTMLButtonElement).click();
    await settle();

    expect(component.form.controls.variants.length).toBe(1);
    expect(component.form.controls.variants.at(0).get('price')?.value).toBe(2_100_000);
    expect(component.form.controls.variants.hasError('requiredVariants')).toBe(false);
    expect(panel.querySelectorAll('app-product-variant-row').length).toBe(1);
  });

  it('tc 11: saving a valid main tab opens the variants tab when that is what blocks it', async () => {
    await mount();
    fillMainTab();
    await settle();

    component.save();
    await settle();

    expect(component.form.controls.variants.hasError('requiredVariants')).toBe(true);
    expect(component.activeTab()).toBe('variants');
  });

  it('tc 3: a value entered on the main tab survives a trip to another tab', async () => {
    await mount();
    fillMainTab();
    await settle();

    component.next();
    await settle();
    expect(component.activeTab()).toBe('variants');

    component.previous();
    await settle();

    expect(component.form.controls.name.value).toBe('هدفون سونی');
    expect((fixture.nativeElement.querySelector('#product-name') as HTMLInputElement).value).toBe(
      'هدفون سونی',
    );
  });

  it('tc 4: an invalid current tab blocks moving forward and marks its controls touched', async () => {
    await mount();

    component.next();
    await settle();

    expect(component.activeTab()).toBe('main');
    expect(component.form.controls.name.touched).toBe(true);
    expect(component.form.controls.categoryId.touched).toBe(true);
  });

  it('tc 8: derives the slug from the name until the user edits it manually', async () => {
    await mount();

    component.form.controls.name.setValue('لپ‌تاپ ایسوس');
    fixture.detectChanges();
    expect(component.form.controls.slug.value).toBe('laptop-asus');

    component.form.controls.slug.setValue('custom-slug');
    component.onSlugInput();
    component.form.controls.name.setValue('هدفون سونی');
    fixture.detectChanges();

    expect(component.form.controls.slug.value).toBe('custom-slug');
  });

  it('tc 9: enforces the short-description limit and shows the counter', async () => {
    await mount();

    const textarea = fixture.nativeElement.querySelector(
      '#product-short-description',
    ) as HTMLTextAreaElement;
    expect(textarea.getAttribute('maxlength')).toBe('160');

    component.form.controls.shortDescription.setValue('x'.repeat(161));
    fixture.detectChanges();

    expect(component.form.controls.shortDescription.invalid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('۱۶۰');
    expect(fixture.nativeElement.textContent).toContain('۱۶۱');
  });

  it('uses the shared rich-text editor for the product description', async () => {
    await mount();

    const host = fixture.nativeElement.querySelector('app-rich-text-editor') as HTMLElement | null;
    expect(host).toBeTruthy();
    expect(host?.querySelector('p-editor')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('textarea#product-description')).toBeNull();

    const editor = fixture.debugElement.query(By.directive(RichTextEditor));
    const control = (editor.componentInstance as unknown as { content: FormControl<string> })
      .content;

    component.form.controls.description.setValue('<h2>عنوان</h2><p>متن</p>');
    fixture.detectChanges();
    expect(control.value).toContain('<h2>عنوان</h2>');

    control.setValue('<p>تغییر متن</p>');
    expect(component.form.controls.description.value).toBe('<p>تغییر متن</p>');
  });

  it('tc 7/8: reports dirty state for the guard and starts pristine', async () => {
    await mount();

    expect(component.hasUnsavedChanges()).toBe(false);

    component.form.controls.name.setValue('هدفون سونی');
    fixture.detectChanges();

    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('tc 1/3/10: builds full-path categories including hidden rows and keeps brand logos', async () => {
    await mount();

    expect(component.categoryOptions().map((option) => option.path)).toEqual(
      expect.arrayContaining(['لوازم برقی', 'لوازم برقی / صوتی', 'لوازم برقی / دستهٔ حذف‌شده']),
    );
    expect(component.categoryOptions()).toHaveLength(3);
    expect(component.brands().map((brand) => brand.name)).toEqual(['سونی', 'ریزر']);
    expect(component.brands()[0].logo).toBe('/mock/sony.png');
  });

  it('U-13: warns when the selected category is hidden or noindex', async () => {
    await mount();
    component.form.controls.categoryId.setValue('9');
    fixture.detectChanges();

    expect(component.categoryWarning()).toContain('این دسته در سایت مخفی است');
    expect(component.categoryWarning()).toContain('در گوگل ایندکس نمی‌شود');
    const warning = fixture.nativeElement.querySelector('[data-category-warning]') as HTMLElement;
    expect(warning?.textContent).toContain('مخفی');
    expect(warning?.textContent).toContain('ایندکس نمی‌شود');

    component.form.controls.categoryId.setValue('3');
    fixture.detectChanges();
    expect(component.categoryWarning()).toBeNull();
  });

  it('tc 10: the form surfaces are dark-mode ready', async () => {
    await mount();

    const card = fixture.nativeElement.querySelector('form > div') as HTMLElement;
    expect(card.className).toContain('dark:bg-gray-800');
    expect(card.className).toContain('dark:border-gray-700');
  });

  it('tc 9: hides a message until touched, then shows the typed error', async () => {
    await mount();

    expect(component.errorFor('name')).toBeNull();

    component.form.controls.name.markAsTouched();
    fixture.detectChanges();

    expect(component.errorFor('name')).toContain('الزامی');
    expect(fixture.nativeElement.textContent).toContain('نام محصول الزامی است.');
  });

  it('tc 1/2/3/5/6: each field rejects its documented invalid value', async () => {
    await mount();

    const controls = component.form.controls;

    controls.name.setValue('ab');
    expect(controls.name.hasError('minlength')).toBe(true);

    controls.name.setValue('   ');
    expect(controls.name.hasError('required')).toBe(true);

    controls.slug.setValue('BAD SLUG');
    expect(controls.slug.hasError('pattern')).toBe(true);

    controls.categoryId.setValue('');
    expect(controls.categoryId.hasError('required')).toBe(true);

    controls.price.setValue(0);
    expect(controls.price.hasError('positive')).toBe(true);

    controls.stock.setValue(-1);
    expect(controls.stock.hasError('negative')).toBe(true);
  });

  it('tc 7: maps a server slug error onto the control and shows it', async () => {
    await mount();

    component.applyServerErrors({ slug: ['این نامک قبلاً استفاده شده است.'] });
    fixture.detectChanges();

    expect(component.form.controls.slug.hasError('server')).toBe(true);
    expect(component.errorFor('slug')).toBe('این نامک قبلاً استفاده شده است.');
    expect(fixture.nativeElement.textContent).toContain('این نامک قبلاً استفاده شده است.');
  });

  it('tc 10: a server error clears when the value is corrected', async () => {
    await mount();

    component.applyServerErrors({ slug: ['این نامک قبلاً استفاده شده است.'] });
    component.form.controls.slug.setValue('new-slug');
    fixture.detectChanges();

    expect(component.form.controls.slug.hasError('server')).toBe(false);
    expect(component.errorFor('slug')).toBeNull();
  });

  it('tc 10: correcting a local value clears its error immediately', async () => {
    await mount();

    const name = component.form.controls.name;
    name.setValue('ab');
    name.markAsTouched();
    expect(component.errorFor('name')).toContain('حداقل');

    name.setValue('کیف');
    expect(component.errorFor('name')).toBeNull();
  });

  it('BO-F11 tc 9: the gallery tab hosts the variant gallery, defaulting to variant 1', async () => {
    await mount();
    fillMainTab();
    component.selectTab('variants');
    component.form.controls.variants.push(
      createVariantGroup(new FormBuilder(), {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-BLK', stock: 4, imageUrls: ['/images/products/variant.jpg'] },
      }),
    );
    fixture.detectChanges();
    await settle();

    component.selectTab('gallery');
    await settle();

    const panel = fixture.nativeElement.querySelector('#panel-gallery') as HTMLElement;
    expect(panel.querySelector('app-product-variant-gallery')).toBeTruthy();
    expect(panel.textContent).toContain('تصاویر واریانت‌ها');
    expect(panel.textContent).toContain('تصاویر واریانت ۱');
    expect(panel.querySelectorAll('[data-variant-gallery-tab]').length).toBe(1);
    expect(
      panel
        .querySelector('[data-variant-gallery-selected]')
        ?.getAttribute('data-variant-gallery-selected'),
    ).toBe('0');
    expect(panel.querySelector('[data-variant-image-card]')).toBeTruthy();
  });

  it('requires an image for every variant and opens the missing variant in the gallery', async () => {
    await mount();
    fillMainTab();
    const fb = new FormBuilder();
    component.form.controls.variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-BLK', price: 2_100_000, stock: 4, imageUrls: ['/images/a.jpg'] },
      }),
    );
    component.form.controls.variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-WHT', price: 2_200_000, stock: 2 },
      }),
    );
    fixture.detectChanges();

    component.save();
    await settle();

    expect(service.createCalls).toBe(0);
    expect(component.activeTab()).toBe('gallery');
    expect(component.galleryVariantIndex()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain(
      'برای این واریانت حداقل یک تصویر وارد کنید.',
    );

    const gallery = fixture.debugElement.query(By.css('app-product-variant-gallery'))
      .componentInstance as ProductVariantGallery;
    await gallery.addFiles([new File([new Uint8Array(20)], 'white.webp', { type: 'image/webp' })]);
    await settle();

    expect(service.uploadedFiles.map((file) => file.name)).toEqual(['white.webp']);
    component.save();
    await settle();

    expect(service.createCalls).toBe(1);
    expect(service.lastDto?.variants?.map((variant) => variant.imageUrls)).toEqual([
      ['/images/a.jpg'],
      ['/media/variant-1.webp'],
    ]);
  });

  it('blocks moving forward from the gallery while any variant still has no image', async () => {
    await mount();
    fillMainTab();
    component.form.controls.variants.push(
      createVariantGroup(new FormBuilder(), {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-BLK', price: 2_100_000, stock: 4 },
      }),
    );
    fixture.detectChanges();

    component.selectTab('gallery');
    await settle();
    component.next();
    fixture.detectChanges();

    expect(component.activeTab()).toBe('gallery');
    expect(fixture.nativeElement.querySelector('[data-variant-image-required]')).toBeTruthy();
  });

  // ─── BO-F12 · inventory fields ────────────────────────────────────────────

  it('BO-F12 tc 1/2/8: rejects a negative or non-numeric stock and accepts zero', async () => {
    await mount();

    const { stock, lowStockThreshold } = component.form.controls;

    stock.setValue(-1);
    stock.markAsTouched();
    expect(stock.hasError('negative')).toBe(true);
    expect(component.errorFor('stock')).toContain('منفی');

    stock.setValue(Number.NaN);
    expect(stock.hasError('number')).toBe(true);
    expect(component.errorFor('stock')).toContain('عدد');

    stock.setValue(0);
    expect(stock.valid).toBe(true);

    lowStockThreshold.setValue(-2);
    expect(lowStockThreshold.hasError('negative')).toBe(true);
  });

  it('BO-F12 tc 4/9: the variant rows own the total once there is one', async () => {
    await mount();
    fillMainTab();

    const fb = new FormBuilder();
    const variants = component.form.controls.variants;

    variants.push(
      createVariantGroup(fb, { basePrice: 2_100_000, seed: { sku: 'SKU-1', stock: 4 } }),
    );
    variants.push(
      createVariantGroup(fb, { basePrice: 2_100_000, seed: { sku: 'SKU-2', stock: 6 } }),
    );

    expect(component.inventory()).toEqual({ total: 10, threshold: 5, derived: true });
    expect(component.form.controls.stock.value).toBe(10);

    component.selectTab('inventory');
    await settle();

    const panel = fixture.nativeElement.querySelector('#panel-inventory') as HTMLElement;
    const stockInput = panel.querySelector('#product-stock') as HTMLInputElement;

    expect(stockInput.readOnly).toBe(true);
    expect(panel.textContent).toContain('۱۰');
    expect(panel.textContent).toContain('واریانت‌ها');

    // Deleting the last row hands the field back to the user (tc 4).
    variants.clear();
    expect(component.inventory().derived).toBe(false);
    expect(component.form.controls.stock.value).toBe(10);
  });

  // ─── BO-F13 · submit, map errors, retry ───────────────────────────────────

  it('BO-F13 tc 1/2: a successful save toasts, unlocks the guard and opens the edit page', async () => {
    await mount();
    fillValidForm();

    component.save();
    await settle();

    expect(service.createCalls).toBe(1);
    expect(component.submitting()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/products', '42', 'edit']);
    // The guard must not ask about the dirty form we just saved (tc 2/9).
    expect(component.hasUnsavedChanges()).toBe(false);
  });

  it('BO-F13 tc 4: a second click while the POST is in flight is ignored', async () => {
    await mount();
    fillValidForm();
    goToLastTab();

    service.pending = new Subject<Product>();
    component.save();
    component.save();
    component.save();
    fixture.detectChanges();

    expect(service.createCalls).toBe(1);
    expect(component.submitting()).toBe(true);
    expect((fixture.nativeElement.querySelector('[data-save]') as HTMLButtonElement).disabled).toBe(
      true,
    );

    service.pending.next({ ...CREATED });
    await settle();

    expect(component.submitting()).toBe(false);
  });

  it('BO-F13 tc 3/7: a 422 lands on the right control, keeps the data and can be retried', async () => {
    await mount();
    fillValidForm();

    service.createError = new ApiError('VALIDATION', 'اطلاعات محصول معتبر نیست.', 422, {
      slug: ['این نامک قبلاً استفاده شده است.'],
    });

    component.save();
    await settle();

    expect(component.form.controls.slug.hasError('server')).toBe(true);
    expect(component.form.controls.slug.touched).toBe(true);
    expect(component.errorFor('slug')).toBe('این نامک قبلاً استفاده شده است.');
    expect(component.activeTab()).toBe('main');
    expect(component.saveError()).toBe('اطلاعات محصول معتبر نیست.');
    // Nothing was cleared: the user corrects one field instead of retyping.
    expect(component.form.controls.name.value).toBe('هدفون سونی');
    expect(component.form.controls.variants.length).toBe(1);

    // A tab switch destroys and re-creates the panel, which re-registers
    // `formControlName` and re-runs the validators. The server message must
    // survive that, or a 422 on a field the user is not looking at disappears
    // the moment they go to look at it.
    component.selectTab('variants');
    component.selectTab('main');
    fixture.detectChanges();
    expect(component.errorFor('slug')).toBe('این نامک قبلاً استفاده شده است.');

    service.createError = null;
    component.save();
    await settle();

    expect(service.createCalls).toBe(2);
    expect(component.errorFor('slug')).toBeNull();
  });

  it('BO-F13 tc 5: a network failure offers «تلاش دوباره» and keeps every value', async () => {
    await mount();
    fillValidForm();
    goToLastTab();

    service.createError = new Error('offline');
    component.save();
    await settle();

    expect(component.saveError()).toContain('ناموفق');
    expect(component.submitting()).toBe(false);
    expect(component.form.controls.name.value).toBe('هدفون سونی');

    const retry = fixture.nativeElement.querySelector('[data-retry-save]') as HTMLButtonElement;
    expect(retry).toBeTruthy();
    expect(retry.textContent).toContain('تلاش دوباره');

    service.createError = null;
    retry.click();
    await settle();

    expect(service.createCalls).toBe(2);
    expect(component.saveError()).toBeNull();
  });

  // ─── U-09 · publish confirm in the form ───────────────────────────────────

  it('U-09: a published save with warnings asks first and cancel sends nothing', async () => {
    await mount();
    fillValidForm(); // no description, no image alt, no SEO meta yet
    component.form.controls.status.setValue('published');

    const confirm = vi.spyOn(TestBed.inject(ConfirmService), 'confirm').mockResolvedValue(false);
    component.save();
    await settle();

    expect(confirm).toHaveBeenCalledTimes(1);
    const options = confirm.mock.calls[0][0];
    expect(options.message).toContain('توضیح کوتاه');
    expect(options.message).toContain('سئو ناقص');
    expect(options.message).toContain('تصویر بدون متن جایگزین');
    expect(options.header).toBe('انتشار با هشدار');

    expect(service.createCalls).toBe(0);
    expect(component.submitting()).toBe(false);
    // The form is exactly as the user left it.
    expect(component.form.controls.status.value).toBe('published');
    expect(component.form.controls.name.value).toBe('هدفون سونی');
  });

  it('U-09: accepting the confirm sends the published product', async () => {
    await mount();
    fillValidForm();
    component.form.controls.status.setValue('published');

    vi.spyOn(TestBed.inject(ConfirmService), 'confirm').mockResolvedValue(true);
    component.save();
    await settle();

    expect(service.createCalls).toBe(1);
    expect(service.lastDto?.status).toBe('published');
  });

  it('U-09: editing a product that is already published never asks', async () => {
    const confirm = vi.spyOn(TestBed.inject(ConfirmService), 'confirm').mockResolvedValue(false);

    await mount();
    fixture.componentRef.setInput('edit', { product: { ...EDITED, status: 'published' } });
    fixture.detectChanges();
    await settle();

    component.save();
    await settle();

    expect(confirm).not.toHaveBeenCalled();
    expect(service.updateCalls).toBe(1);
  });

  it('U-09: a draft save asks nothing, and a clean checklist publishes silently', async () => {
    await mount();
    fillValidForm();
    const confirm = vi.spyOn(TestBed.inject(ConfirmService), 'confirm').mockResolvedValue(false);

    component.save();
    await settle();
    expect(confirm).not.toHaveBeenCalled();
    expect(service.createCalls).toBe(1);

    // Complete every checklist row, then publish: nothing left to warn about.
    component.form.controls.status.setValue('published');
    component.form.controls.brandId.setValue('5');
    component.form.controls.description.setValue('د'.repeat(80));
    component.form.controls.seoTitle.setValue('هدفون سونی');
    component.form.controls.seoDescription.setValue('هدفون بی‌سیم سونی با حذف نویز.');
    component.images.push(
      createImageGroup(new FormBuilder(), { url: '/images/products/1.jpg', alt: 'هدفون سونی' }),
    );
    fixture.detectChanges();

    expect(component.seoHealthRemaining()).toBe(0);

    component.save();
    await settle();

    expect(confirm).not.toHaveBeenCalled();
    expect(service.createCalls).toBe(2);
    expect(service.lastDto?.status).toBe('published');
  });

  it('BO-F12 tc 5/9: the status pill follows the total and the threshold', async () => {
    await mount();

    expect(component.inventoryLevel()).toBe('out');
    component.form.controls.stock.setValue(10);
    component.form.controls.lowStockThreshold.setValue(5);
    expect(component.inventoryLevel()).toBe('ok');
    expect(component.inventoryStatus().label).toBe('موجود');

    component.form.controls.lowStockThreshold.setValue(10);
    expect(component.inventoryLevel()).toBe('low');
    expect(component.inventoryStatus().label).toBe('کم‌موجودی');

    component.form.controls.stock.setValue(0);
    expect(component.inventoryStatus().label).toBe('ناموجود');
  });

  // ─── BO-F14 · edit mode ───────────────────────────────────────────────────

  /** Mount, then hand the component the resolver's product and let it hydrate. */
  async function mountEdit(): Promise<void> {
    await mount();
    fixture.componentRef.setInput('edit', { product: EDITED });
    fixture.detectChanges();
    await settle();
  }

  it('BO-F14 tc 1/2/3/4: hydrates every tab from the resolved product', async () => {
    await mountEdit();

    const controls = component.form.controls;

    expect(controls.name.value).toBe('هدفون سونی');
    expect(controls.slug.value).toBe('sony-wh1000');
    expect(controls.price.value).toBe(2_100_000);
    expect(controls.purchasePrice.value).toBe(1_500_000);
    expect(component.profit()).toEqual({
      salePrice: 2_100_000,
      purchasePrice: 1_500_000,
      profit: 600_000,
      percent: 40,
    });
    expect(controls.status.value).toBe('draft');
    expect(controls.lowStockThreshold.value).toBe(5);

    expect(component.variants.length).toBe(1);
    expect(component.variants.at(0).get('sku')?.value).toBe('SONY-BLK');
    expect(component.images.length).toBe(1);
    expect(component.images.at(0).get('url')?.value).toBe('/images/products/1.jpg');

    expect(component.inventory()).toEqual({ total: 4, threshold: 5, derived: true });
    expect(component.pageTitle()).toBe('ویرایش محصول');
    expect(component.saveLabel()).toBe('ذخیره تغییرات');
    // A prefilled form the user has not touched must not trip the leave guard.
    expect(component.hasUnsavedChanges()).toBe(false);
  });

  it('BO-F14: edit mode links to the product on the storefront in a new tab', async () => {
    await mountEdit();

    const link = fixture.nativeElement.querySelector('[data-view-storefront]') as HTMLAnchorElement;

    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('http://localhost:5072/product/sony-wh1000');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
    expect(link.textContent).toContain('مشاهده در فروشگاه');
  });

  it('BO-F07: create mode renders no storefront link before the product has an id', async () => {
    await mount();

    expect(fixture.nativeElement.querySelector('[data-view-storefront]')).toBeNull();
  });

  it('BO-F14: renaming a saved product keeps its slug', async () => {
    await mountEdit();

    component.form.controls.name.setValue('هدفون سونی نسخه ۲');

    expect(component.form.controls.slug.value).toBe('sony-wh1000');
  });

  it('BO-F14 tc 7/10: saving without changes PUTs and stays on the page', async () => {
    await mountEdit();

    component.save();
    await settle();

    expect(service.updateCalls).toBe(1);
    expect(service.lastUpdateId).toBe('7');
    expect(service.createCalls).toBe(0);
    expect(component.submitting()).toBe(false);
    expect(component.hasUnsavedChanges()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('purchase tab: shows the live profit against the site price and sends the cost', async () => {
    await mount();
    fillValidForm();
    component.form.controls.purchasePrice.setValue(1_500_000);
    component.selectTab('purchase');
    await settle();

    const panel = fixture.nativeElement.querySelector('#panel-purchase') as HTMLElement;
    expect(panel).toBeTruthy();
    expect(panel.textContent).toContain('قیمت خرید و سود فروش');
    expect(component.profit()).toEqual({
      salePrice: 2_100_000,
      purchasePrice: 1_500_000,
      profit: 600_000,
      percent: 40,
    });
    expect(panel.querySelector('[data-profit-sale]')?.textContent).toContain('۲٬۱۰۰٬۰۰۰');
    expect(panel.querySelector('[data-profit-amount]')?.textContent).toContain('۶۰۰٬۰۰۰');
    expect(panel.querySelector('[data-profit-percent]')?.textContent).toContain('۴۰');

    component.save();
    await settle();

    expect(service.createCalls).toBe(1);
    expect(service.lastDto?.purchasePrice).toBe(1_500_000);
  });

  it('purchase tab: without a purchase price it shows the hint instead of profit', async () => {
    await mount();
    fillValidForm();
    component.selectTab('purchase');
    await settle();

    expect(component.profit().profit).toBeNull();
    const panel = fixture.nativeElement.querySelector('#panel-purchase') as HTMLElement;
    expect(panel.querySelector('[data-profit-hint]')?.textContent).toContain('قیمت خرید');
    expect(panel.querySelector('[data-profit-amount]')).toBeNull();
  });

  it('BO-F14 tc 6: a failed load replaces the form with a retry block', async () => {
    await mount();
    fixture.componentRef.setInput('edit', { error: 'دریافت اطلاعات محصول ناموفق بود.' });
    fixture.detectChanges();
    await settle();

    expect(fixture.nativeElement.querySelector('#panel-main')).toBeNull();
    const retry = fixture.nativeElement.querySelector('[data-retry-load]') as HTMLButtonElement;
    expect(retry).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('ناموفق');
  });
  // ─── BO-F16 · slug uniqueness, suggestion, copy ───────────────────────────

  /** The debounce is 400 ms; `settle` would resolve before the request fires. */
  function afterDebounce(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 450));
  }

  it('BO-F16 tc 4: a taken slug shows the server suggestion and applies it in one click', async () => {
    await mount();
    fillMainTab();
    service.slugCheck = { available: false, suggestion: 'hdfon-sony-2' };

    component.form.controls.slug.setValue('hdfon-sony');
    await afterDebounce();
    fixture.detectChanges();

    expect(component.slugStatus()).toBe('taken');
    expect(component.slugSuggestion()).toBe('hdfon-sony-2');
    expect(fixture.nativeElement.textContent).toContain('این نامک قبلاً استفاده شده است.');

    const suggestion = fixture.nativeElement.querySelector(
      '[data-use-suggestion]',
    ) as HTMLButtonElement;
    expect(suggestion.textContent).toContain('hdfon-sony-2');

    service.slugCheck = { available: true, suggestion: 'hdfon-sony-2' };
    suggestion.click();
    await afterDebounce();
    fixture.detectChanges();

    expect(component.form.controls.slug.value).toBe('hdfon-sony-2');
    expect(component.slugStatus()).toBe('free');
  });

  it('BO-F16 tc 9: a free slug says so and the preview prints the URL', async () => {
    await mount();
    fillMainTab();

    component.form.controls.slug.setValue('free-slug');
    await afterDebounce();
    fixture.detectChanges();

    expect(component.slugStatus()).toBe('free');
    expect(fixture.nativeElement.textContent).toContain('/products/free-slug');
  });

  it('BO-F16 tc 10: the copy button puts the slug on the clipboard', async () => {
    await mount();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    component.form.controls.slug.setValue('copy-me');
    await component.copySlug();

    expect(writeText).toHaveBeenCalledWith('copy-me');
    expect(component.slugCopied()).toBe(true);
  });
  it('BO-F16 tc 13: a failed lookup stays quiet and never disables saving', async () => {
    await mount();
    fillValidForm();
    service.slugCheckFails = true;

    component.form.controls.slug.setValue('unknown-slug');
    await afterDebounce();
    fixture.detectChanges();

    expect(component.slugStatus()).toBe('error');
    expect(component.slugSuggestion()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('قبلاً استفاده شده است.');

    // The save button is bound to `submitting`, not to the check.
    const save = fixture.nativeElement.querySelector('app-page-header button:last-of-type');
    expect((save as HTMLButtonElement).disabled).toBe(false);
  });

  // ─── U-08 · SEO fields ────────────────────────────────────────────────────

  it('U-08: the title counter is green to 60, amber to 70 and red past it', async () => {
    await mount();

    const title = component.form.controls.seoTitle;

    title.setValue('x'.repeat(60));
    expect(component.seoTitleLength()).toBe(60);
    expect(component.seoTitleTone()).toBe('ok');
    expect(title.valid).toBe(true);

    title.setValue('x'.repeat(61));
    expect(component.seoTitleTone()).toBe('long');
    expect(title.valid).toBe(true);

    title.setValue('x'.repeat(70));
    expect(component.seoTitleTone()).toBe('long');
    expect(component.seoOverLimit()).toBe(false);

    title.setValue('x'.repeat(71));
    expect(component.seoTitleTone()).toBe('over');
    expect(title.hasError('maxlength')).toBe(true);
    expect(component.seoOverLimit()).toBe(true);

    fixture.detectChanges();
    const save = fixture.nativeElement.querySelector(
      'app-page-header button:last-of-type',
    ) as HTMLButtonElement;
    expect(save.disabled).toBe(false);

    // The footer button is the one on the last tab («قیمت خرید و سود»); the
    // same binding was removed from both, so pin both.
    component.activeTab.set('purchase');
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    const footerSave = fixture.nativeElement.querySelector('[data-save]') as HTMLButtonElement;
    expect(footerSave.disabled).toBe(false);
  });

  it('U-08: the tone change is announced once, not on every keystroke', async () => {
    await mount();

    const title = component.form.controls.seoTitle;
    const counter = fixture.nativeElement.querySelector(
      '#product-seo-title-counter',
    ) as HTMLElement;
    const status = fixture.nativeElement.querySelector('#product-seo-title-status') as HTMLElement;

    expect(counter.getAttribute('aria-live')).toBeNull();
    expect(status.getAttribute('role')).toBe('status');
    expect(status.textContent.trim()).toBe('');

    title.setValue('x'.repeat(61));
    fixture.componentRef.changeDetectorRef.markForCheck();
    await settle();
    const longCounter = fixture.nativeElement.querySelector(
      '#product-seo-title-counter',
    ) as HTMLElement;
    const longStatus = fixture.nativeElement.querySelector(
      '#product-seo-title-status',
    ) as HTMLElement;
    expect(longCounter.textContent).toContain('بلندتر از حد پیشنهادی');
    expect(longStatus.textContent).toContain('از حد پیشنهادی گذشت');

    title.setValue('x'.repeat(71));
    fixture.componentRef.changeDetectorRef.markForCheck();
    await settle();
    const overCounter = fixture.nativeElement.querySelector(
      '#product-seo-title-counter',
    ) as HTMLElement;
    const overStatus = fixture.nativeElement.querySelector(
      '#product-seo-title-status',
    ) as HTMLElement;
    expect(overCounter.textContent).toContain('بیش از سقف');
    expect(overStatus.textContent).toContain('از سقف گذشت؛ ذخیره مسدود است');
  });

  it('U-08: an over-cap save opens the main tab, shows the error and takes focus', async () => {
    await mount();
    fillMainTab();
    component.form.controls.seoTitle.setValue('x'.repeat(71));
    component.activeTab.set('inventory');
    fixture.detectChanges();

    component.save();
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    expect(component.activeTab()).toBe('main');
    expect(component.submitting()).toBe(false);
    expect(service.createCalls).toBe(0);
    expect(navigate).not.toHaveBeenCalled();
    expect(component.errorFor('seoTitle')).toContain('حداکثر ۷۰');
    expect(fixture.nativeElement.textContent).toContain('حداکثر ۷۰ کاراکتر مجاز است.');
    expect(document.activeElement?.id).toBe('product-seo-title');

    const titleInput = fixture.nativeElement.querySelector(
      '#product-seo-title',
    ) as HTMLInputElement;
    expect(titleInput.getAttribute('aria-describedby')).toContain('product-seo-title-error');
  });

  it('U-08: a description-only over-cap focuses the description field', async () => {
    await mount();
    fillMainTab();
    component.form.controls.seoDescription.setValue('x'.repeat(161));
    fixture.detectChanges();

    component.save();
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    expect(component.activeTab()).toBe('main');
    expect(component.errorFor('seoDescription')).toContain('حداکثر ۱۶۰');
    expect(fixture.nativeElement.textContent).toContain('حداکثر ۱۶۰ کاراکتر مجاز است.');
    expect(document.activeElement?.id).toBe('product-seo-description');
    expect(service.createCalls).toBe(0);
  });

  it('U-08: a sane value keeps the error id out of aria-describedby', async () => {
    await mount();
    await settle();

    const titleInput = fixture.nativeElement.querySelector(
      '#product-seo-title',
    ) as HTMLInputElement;
    const describedBy = titleInput.getAttribute('aria-describedby') ?? '';

    expect(describedBy).toContain('product-seo-title-hint');
    expect(describedBy).toContain('product-seo-title-counter');
    expect(describedBy).not.toContain('product-seo-title-error');
  });

  it('U-08: the description counter is green to 155, amber to 160 and red past it', async () => {
    await mount();

    const description = component.form.controls.seoDescription;

    description.setValue('x'.repeat(155));
    expect(component.seoDescriptionTone()).toBe('ok');

    description.setValue('x'.repeat(156));
    expect(component.seoDescriptionTone()).toBe('long');
    expect(description.valid).toBe(true);

    description.setValue('x'.repeat(160));
    expect(component.seoDescriptionTone()).toBe('long');

    description.setValue('x'.repeat(161));
    expect(component.seoDescriptionTone()).toBe('over');
    expect(description.hasError('maxlength')).toBe(true);
    expect(component.seoOverLimit()).toBe(true);
  });

  it('U-08: surrounding space does not count toward the cap', async () => {
    await mount();

    component.form.controls.seoTitle.setValue(`  ${'x'.repeat(70)}  `);

    expect(component.seoTitleLength()).toBe(70);
    expect(component.form.controls.seoTitle.valid).toBe(true);
  });

  it('U-08: the counter is live and the SERP preview shows the typed meta', async () => {
    await mount();
    component.form.controls.slug.setValue('sony-wh1000');
    component.form.controls.seoTitle.setValue('هدفون سونی WH-1000XM5');
    component.form.controls.seoDescription.setValue('حذف نویز فعال و ۳۰ ساعت باتری.');
    await settle();

    const counter = fixture.nativeElement.querySelector(
      '#product-seo-title-counter',
    ) as HTMLElement;
    expect(counter.textContent).toContain('تقریبی');
    // 21 characters, in Persian digits: the meter followed the typed value.
    expect(counter.textContent).toContain('۲۱');

    const titleInput = fixture.nativeElement.querySelector(
      '#product-seo-title',
    ) as HTMLInputElement;
    expect(titleInput.getAttribute('aria-describedby')).toContain('product-seo-title-hint');

    const preview = fixture.nativeElement.querySelector(
      '[aria-label="پیش‌نمایش نتیجهٔ جستجو"]',
    ) as HTMLElement;
    expect(preview.textContent).toContain('هدفون سونی WH-1000XM5');
    expect(preview.textContent).toContain('sony-wh1000');
    expect(preview.textContent).toContain('حذف نویز فعال و ۳۰ ساعت باتری.');
  });

  it('U-08: edit mode hydrates the saved SEO text', async () => {
    await mountEdit();

    expect(component.form.controls.seoTitle.value).toBe('هدفون سونی WH-1000XM5 | دیجی‌بیت');
    expect(component.form.controls.seoDescription.value).toBe(
      'هدفون بی‌سیم با حذف نویز فعال و ۳۰ ساعت باتری.',
    );
  });

  it('U-08: a 400 carrying seoTitle lands under that field and clears on edit', async () => {
    await mount();
    fillValidForm();
    component.form.controls.seoTitle.setValue('عنوان کوتاه');
    service.createError = new ApiError('VALIDATION', 'عنوان سئو معتبر نیست.', 400, {
      seoTitle: ['عنوان سئو حداکثر ۷۰ کاراکتر است.'],
    });

    component.save();
    await settle();

    expect(service.createCalls).toBe(1);
    expect(component.form.controls.seoTitle.hasError('server')).toBe(true);
    expect(component.errorFor('seoTitle')).toBe('عنوان سئو حداکثر ۷۰ کاراکتر است.');
    expect(fixture.nativeElement.textContent).toContain('عنوان سئو حداکثر ۷۰ کاراکتر است.');
    expect(component.activeTab()).toBe('main');

    component.form.controls.seoTitle.setValue('عنوان اصلاح‌شده');
    fixture.detectChanges();

    expect(component.errorFor('seoTitle')).toBeNull();
  });

  // ─── U-09 · SEO health checklist ──────────────────────────────────────────

  /** The summary line above the four rows. */
  function healthSummary(): HTMLElement {
    return fixture.nativeElement.querySelector('[data-seo-health-summary]') as HTMLElement;
  }

  it('U-09: the checklist turns ready once all four rows are answered', async () => {
    await mount();
    fillMainTab();
    component.form.patchValue({
      brandId: '5',
      description: 'د'.repeat(80),
      seoTitle: 'هدفون سونی',
      seoDescription: 'حذف نویز فعال.',
    });
    component.images.push(
      createImageGroup(new FormBuilder(), { url: '/images/products/1.jpg', alt: 'هدفون سونی' }),
    );
    await settle();

    expect(fixture.nativeElement.querySelectorAll('[data-seo-health]').length).toBe(4);
    expect(component.seoHealthRemaining()).toBe(0);
    expect(healthSummary().textContent).toContain('آماده انتشار');
  });

  it('U-09: an incomplete product says how many rows are left, with a word per row', async () => {
    await mount();
    component.form.controls.brandId.setValue('5');
    await settle();

    expect(component.seoHealthRemaining()).toBe(3);
    expect(healthSummary().textContent).toContain('۳ مورد مانده');

    const brand = fixture.nativeElement.querySelector('[data-seo-health="brand"]') as HTMLElement;
    const description = fixture.nativeElement.querySelector(
      '[data-seo-health="description"]',
    ) as HTMLElement;

    expect(brand.textContent).toContain('درست');
    expect(description.textContent).toContain('نیاز به کار');
    expect(description.textContent).toContain('۰ از ۸۰');
  });
});
