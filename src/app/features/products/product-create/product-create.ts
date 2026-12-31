import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { environment } from '@env/environment';
import { PageHeader } from '@shared/components/page-header/page-header';
import { RichTextEditor } from '@shared/components/rich-text-editor/rich-text-editor';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { SelectOption } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import {
  SEO_DESCRIPTION_LONG,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_LONG,
  SEO_TITLE_MAX,
  SEO_TONE_CLASS,
  seoLength,
  seoLengthTone,
  seoLengthValidator,
} from '@shared/utils/seo';
import type { SeoLengthTone } from '@shared/utils/seo';
import { slugify } from '@shared/utils/slugify';
import { PrimeTemplate } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import type { Observable } from 'rxjs';
import {
  catchError,
  concat,
  debounceTime,
  defaultIfEmpty,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  take,
} from 'rxjs';

import type {
  Product,
  ProductAuditEntry,
  ProductBrandOption,
  ProductStatus,
  SlugCheck,
} from '../models/product.model';
import { PriceInputDirective } from '../price-input.directive';
import type { ProductEditResult } from '../product-edit/product-edit.resolver';
import {
  createImageArray,
  createImageGroup,
  revokeImageUrl,
} from '../product-gallery/gallery-form';
import { ProductVariantGallery } from '../product-gallery/variant-gallery';
import { STOCK_LEVEL_META, stockLevel } from '../product-stock';
import { ProductVariantEditor } from '../product-variants/product-variant-editor';
import {
  createVariantArray,
  createVariantGroup,
  imageArrayOf,
  sumVariantStock,
  variantImageEntries,
} from '../product-variants/variant-form';
import { ProductLookupsService } from '../services/product-lookups.service';
import { ProductsService } from '../services/products.service';

import { buildCategoryOptions } from './category-options';
import type { CategoryOption } from './category-options';
import { toCreateProductDto } from './product-payload';
import {
  SHORT_DESCRIPTION_MAX,
  fieldError,
  nonNegativeNumberValidator,
  positivePriceValidator,
  productNameValidator,
  productSlugValidator,
  purchasePriceValidator,
  shortDescriptionValidator,
} from './product-validators';
import type { ProductField } from './product-validators';
import { siteSalePrice, profitSummary } from './profit';
import type { ProfitSummary } from './profit';
import { buildSeoHealth } from './seo-health';
import type { SeoHealthId, SeoHealthRow } from './seo-health';

/** The five sections of the product form (BO-F07). */
type ProductTabId = 'main' | 'variants' | 'gallery' | 'inventory' | 'purchase';

/**
 * How long the slug field waits before asking the server about uniqueness
 * (BO-F16). 400 ms is longer than the 300 ms search debounce on the list: a slug
 * is typed in bursts, and every keystroke in it would otherwise be a request.
 */
const SLUG_DEBOUNCE_MS = 400;

/** How long «کپی شد» stays on the copy button before it becomes a copy icon again. */
const SLUG_COPY_FEEDBACK_MS = 1500;

/** What the slug field knows at the moment. */
type SlugStatus = 'idle' | 'checking' | 'free' | 'taken' | 'error';

/**
 * One answer from the uniqueness check.
 *
 * Three outcomes instead of `SlugCheck | null`, because `null` would have to
 * mean both "nothing to check" and "the check failed", and the field shows a
 * different sentence for each.
 */
type SlugCheckResult =
  | { readonly kind: 'skip' }
  | { readonly kind: 'error' }
  | { readonly kind: 'done'; readonly check: SlugCheck };

interface ProductTab {
  readonly id: ProductTabId;
  readonly label: string;
  readonly icon: string;
}

const TABS: readonly ProductTab[] = [
  { id: 'main', label: 'اطلاعات اصلی', icon: 'pi pi-info-circle' },
  { id: 'variants', label: 'واریانت‌ها', icon: 'pi pi-box' },
  { id: 'gallery', label: 'گالری تصاویر', icon: 'pi pi-images' },
  { id: 'inventory', label: 'موجودی', icon: 'pi pi-warehouse' },
  { id: 'purchase', label: 'قیمت خرید و سود', icon: 'pi pi-chart-line' },
];

// Mutable array: PrimeNG's `[options]` input is typed `any[]`, and a readonly
// one fails template type-checking (TS4104).
const STATUS_OPTIONS: SelectOption<ProductStatus>[] = [
  { value: 'published', label: 'منتشر شده' },
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'inactive', label: 'غیرفعال' },
];

/**
 * The words the publish confirm uses for the soft warnings (U-09).
 *
 * The same names the product list's chips carry, so the two screens cannot
 * describe one gap with two vocabularies. `brand` is absent on purpose: it is a
 * hard gate the server refuses with a 422 and a field message, not a warning to
 * publish past.
 */
const PUBLISH_WARNING_LABELS: Record<Exclude<SeoHealthId, 'brand'>, string> = {
  description: 'توضیح کوتاه',
  imageAlt: 'تصویر بدون متن جایگزین',
  meta: 'سئو ناقص',
};

/** The short-description limit is enforced by `shortDescriptionValidator`. */

/**
 * The inventory tab's numbers (BO-F12).
 *
 * `total` is what the form will send as `stock`, `threshold` is the warning line
 * the user edits, and `derived` says where `total` came from — the variant rows
 * or the manual field. The tab prints them together so the screen has ONE stock
 * number (tc 9) instead of a manual field that disagrees with the variant list.
 */
interface InventorySnapshot {
  readonly total: number;
  readonly threshold: number;
  readonly derived: boolean;
}

/**
 * Products create page — `/products/new` (BO-F07).
 *
 * ONE FormGroup, FIVE TABS
 * ------------------------
 * Every tab binds to the SAME `form` object; switching a tab only changes the
 * `activeTab` signal, so a value entered in «اطلاعات اصلی» is still there after
 * a trip to «موجودی» (tc 3). `variants` is the live BO-F10 array and `images`
 * the live BO-F11 gallery array. Both live on the central group, which is what
 * lets it "cover every tab" (tc 2). The fifth tab, «قیمت خرید و سود», stores
 * the admin-only purchase price and derives the live profit against the price
 * the storefront displays (the cheapest effective variant price).
 *
 * TRACE — a user creates «لپ‌تاپ ایسوس»:
 *
 *   1. `/products/new` mounts `ProductCreate`; `form` is pristine and the first
 *      tab is active.
 *   2. The user types the name. `name.valueChanges` calls `slugify`, which maps
 *      the Persian words through the dictionary and writes `laptop-asus` to the
 *      slug control (tc 8). Typing in the slug field sets `slugEdited`, so a
 *      later name edit no longer overwrites a manual slug.
 *   3. The user picks a category and a price. `next()` validates only the
 *      controls owned by the current tab; an empty name/price keeps the tab open
 *      and marks those controls touched (tc 4).
 *   4. The variants tab hosts the real BO-F10 editor and the gallery tab the
 *      real BO-F11 uploader — both receive THEIR array from this page and never
 *      build their own. The inventory tab edits `stock` and `lowStockThreshold`
 *      on the same group (tc 2/3).
 *   5. The back link or the sidebar triggers `unsavedProductChangesGuard`: if
 *      `form.dirty`, `ConfirmService` asks before leaving (tc 7). A browser
 *      refresh is covered by the `beforeunload` listener.
 *   6. «ذخیره» marks every control touched and, while the form is incomplete,
 *      reports the errors instead of navigating. The real POST is BO-F13.
 *
 * WHY NO `p-tabs`
 * ---------------
 * The Arino form is a card with its own strip, not PrimeNG's surface. A small
 * `role=tablist` built from the `TABS` array keeps the look and is testable
 * without a component harness; the panels are plain `@if` branches.
 */
@Component({
  selector: 'app-product-create',
  imports: [
    AssetUrlPipe,
    PageHeader,
    Dialog,
    InputText,
    LoadingDirective,
    PersianDatePipe,
    PersianDigitsPipe,
    PriceInputDirective,
    TomanPipe,
    ProductVariantEditor,
    ProductVariantGallery,
    ReactiveFormsModule,
    RichTextEditor,
    RouterLink,
    Select,
    Textarea,
    PrimeTemplate,
  ],
  templateUrl: './product-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCreate {
  private readonly lookups = inject(ProductLookupsService);

  private readonly products = inject(ProductsService);

  private readonly router = inject(Router);

  private readonly fb = inject(FormBuilder);

  private readonly toast = inject(ToastService);

  private readonly confirm = inject(ConfirmService);

  private readonly destroyRef = inject(DestroyRef);

  /**
   * The edit route's resolved data (BO-F14); `null` on `/products/new`.
   *
   * Bound from the router's `resolve: { edit: productEditResolver }` through
   * `withComponentInputBinding()`. It is a WRAPPER because the page has three
   * inputs to tell apart: create (null), a product to hydrate, and a load that
   * failed (tc 6).
   */
  readonly edit = input<ProductEditResult | null>(null);

  readonly isEdit = computed(() => this.edit() !== null);

  /** The product being edited, or null on the create route / after a failed load. */
  readonly editedProduct = computed<Product | null>(() => {
    const result = this.edit();

    return result && 'product' in result ? result.product : null;
  });

  /** Public storefront URL of the saved product; null on create or after a failed load. */
  readonly storefrontUrl = computed<string | null>(() => {
    const product = this.editedProduct();

    return product
      ? `${environment.SITE_URL.replace(/\/+$/, '')}/product/${encodeURIComponent(product.slug)}`
      : null;
  });

  /** The sentence the error block prints when the resolver could not load (tc 6). */
  readonly loadError = computed<string | null>(() => {
    const result = this.edit();

    return result && 'error' in result ? result.error : null;
  });

  /** Price/stock audit dialog (UI-022); `null` rows means "not loaded yet". */
  readonly historyOpen = signal(false);

  readonly historyLoading = signal(false);

  readonly historyError = signal<string | null>(null);

  readonly historyRows = signal<readonly ProductAuditEntry[] | null>(null);

  openHistory(): void {
    const product = this.editedProduct();

    if (!product) {
      return;
    }

    this.historyOpen.set(true);
    this.historyLoading.set(true);
    this.historyError.set(null);
    this.historyRows.set(null);

    this.products
      .audit(product.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.historyLoading.set(false);
          this.historyRows.set(rows);
        },
        error: () => {
          this.historyLoading.set(false);
          this.historyError.set('دریافت تاریخچه ناموفق بود.');
        },
      });
  }

  onHistoryVisibility(open: boolean): void {
    this.historyOpen.set(open);
  }

  /** Persian label for the recorded action. */
  auditAction(action: string): string {
    return action === 'variant.update'
      ? 'ویرایش واریانت'
      : action === 'variant.create'
        ? 'ساخت واریانت'
        : action;
  }

  /** A readable one-line summary of the stored JSON; raw text when parsing fails. */
  auditValue(raw: string | null): string {
    if (raw === null || raw === '') {
      return '—';
    }

    try {
      const value = JSON.parse(raw) as Record<string, unknown>;
      const parts: string[] = [];

      if (typeof value['Price'] === 'number') {
        parts.push(`قیمت: ${value['Price'].toLocaleString('fa-IR')}`);
      }

      if ('DiscountPrice' in value) {
        parts.push(
          typeof value['DiscountPrice'] === 'number'
            ? `تخفیف: ${value['DiscountPrice'].toLocaleString('fa-IR')}`
            : 'تخفیف: ندارد',
        );
      }

      if (typeof value['Stock'] === 'number') {
        parts.push(`موجودی: ${value['Stock'].toLocaleString('fa-IR')}`);
      }

      return parts.length > 0 ? parts.join(' · ') : raw;
    } catch {
      return raw;
    }
  }

  readonly pageTitle = computed(() => (this.isEdit() ? 'ویرایش محصول' : 'افزودن محصول'));

  readonly pageDescription = computed(() =>
    this.isEdit() ? 'اطلاعات کالای انتخابی را تغییر دهید' : 'محصول جدید را به فروشگاه اضافه کنید',
  );

  readonly saveLabel = computed(() => (this.isEdit() ? 'ذخیره تغییرات' : 'ذخیره محصول'));

  /**
   * The live uniqueness state of the slug field (BO-F16).
   *
   * TRACE — the user types `sony-wh1000` which already exists:
   *
   *   1. `slug.valueChanges` → 400 ms of quiet → `verifySlug('sony-wh1000')`.
   *   2. `GET /products/slug-check?slug=sony-wh1000` (plus `excludeId` in edit
   *      mode) answers `{ available: false, suggestion: 'sony-wh1000-2' }`.
   *   3. `slugStatus` = `taken`, `slugSuggestion` = `'sony-wh1000-2'`; the field
   *      prints «این نامک قابل استفاده نیست» and a button with the suggestion.
   *   4. Clicking the button writes the suggestion into the control, which
   *      re-runs the check and ends at `free`.
   */
  readonly slugStatus = signal<SlugStatus>('idle');

  /** The server's alternative while the typed slug is taken; `null` otherwise. */
  readonly slugSuggestion = signal<string | null>(null);

  /** True for a moment after the copy button succeeds. */
  readonly slugCopied = signal(false);

  /**
   * The central form.
   *
   * `variants` is a real FormArray with the min-one validator (BO-F10) and
   * `images` a real one without any (a gallery is optional, BO-F11); each row
   * is its own FormGroup and the tab editors mutate these same arrays.
   */
  readonly form = this.fb.nonNullable.group({
    name: ['', productNameValidator],
    slug: ['', productSlugValidator],
    sku: [''],
    categoryId: ['', Validators.required],
    brandId: [''],
    shortDescription: ['', shortDescriptionValidator],
    description: [''],
    // Both empty is legitimate: the storefront then keeps its generated meta
    // (U-08). The validators carry the HARD caps only; 60/155 is a counter, not
    // a rule, because a long title is worse than one line off, not invalid.
    seoTitle: ['', seoLengthValidator(SEO_TITLE_MAX)],
    seoDescription: ['', seoLengthValidator(SEO_DESCRIPTION_MAX)],
    price: [0, positivePriceValidator],
    purchasePrice: [0, purchasePriceValidator],
    stock: [0, nonNegativeNumberValidator],
    lowStockThreshold: [5, nonNegativeNumberValidator],
    status: ['draft' as ProductStatus, Validators.required],
    variants: createVariantArray(this.fb),
    images: createImageArray(this.fb),
  });

  /**
   * The SEO meter's inputs, as signals.
   *
   * The counter and the tone status must re-render when the control changes, and
   * OnPush does not track a plain `control.value` read: a programmatic write (a
   * test, a future autofill) would leave the meter on its first paint. One
   * `valueChanges` subscription per field fixes that without a global tick.
   */
  protected readonly seoTitleValue = toSignal(this.form.controls.seoTitle.valueChanges, {
    initialValue: this.form.controls.seoTitle.value,
  });

  /** Selected variant in the gallery tab; defaults to the first variant. */
  readonly galleryVariantIndex = signal(0);

  /** The live base price, for the «... تومان» hint under the field. */
  readonly priceValue = toSignal(this.form.controls.price.valueChanges, {
    initialValue: this.form.controls.price.value,
  });

  protected readonly seoDescriptionValue = toSignal(
    this.form.controls.seoDescription.valueChanges,
    { initialValue: this.form.controls.seoDescription.value },
  );

  /**
   * U-09: what the product still misses before publishing.
   *
   * A signal refreshed from `form.valueChanges` rather than a computed: the
   * brand and the gallery live inside a FormGroup Angular does not track.
   */
  readonly seoHealth = signal<readonly SeoHealthRow[]>([]);

  /** The rows still open; the template prints this count with Persian digits. */
  readonly seoHealthRemaining = computed(() => this.seoHealth().filter((row) => !row.ok).length);

  /** Guarantees the FormArray is visible to the template and to BO-F10/F11. */
  get variants(): FormArray<FormGroup> {
    return this.form.controls.variants;
  }

  get images(): FormArray<FormGroup> {
    return this.form.controls.images;
  }

  /**
   * Categories with their full path, built from the cached lookup (BO-F09).
   * Loading/error are separate signals so the field can show a spinner or a
   * retry without hiding the rest of the form.
   */
  readonly categoryOptions = computed<CategoryOption[]>(() => [
    ...buildCategoryOptions(this.lookups.categories()),
  ]);

  readonly categoriesLoading = this.lookups.categoriesLoading;

  readonly categoriesError = this.lookups.categoriesError;

  private readonly selectedCategoryId = toSignal(this.form.controls.categoryId.valueChanges, {
    initialValue: this.form.controls.categoryId.value,
  });

  /**
   * U-13: warn before saving when the chosen category hides the product from
   * the storefront menu or keeps the category page out of Google's index.
   */
  readonly categoryWarning = computed(() => {
    const category = this.categoryOptions().find(
      (option) => option.id === this.selectedCategoryId(),
    );

    if (!category) {
      return null;
    }

    const reasons: string[] = [];

    if (category.isActive === false) {
      reasons.push('این دسته در سایت مخفی است.');
    }

    if (category.noIndex === true) {
      reasons.push('این دسته در گوگل ایندکس نمی‌شود.');
    }

    return reasons.length > 0 ? reasons.join(' / ') : null;
  });

  readonly brands = this.lookups.brands;

  /**
   * The brand select needs a real empty option, not a clear icon: the control is
   * non-nullable (`''` means "no brand"), and a clear icon would write `null`
   * into a non-nullable control. The sentinel keeps the value a string.
   */
  readonly brandOptions = computed<ProductBrandOption[]>(() => [
    { id: '', name: 'بدون برند', logo: null },
    ...this.lookups.brands(),
  ]);

  readonly brandsLoading = this.lookups.brandsLoading;

  readonly brandsError = this.lookups.brandsError;

  readonly tabs: readonly ProductTab[] = TABS;

  readonly activeTab = signal<ProductTabId>('main');

  readonly activeIndex = computed(() => this.tabs.findIndex((tab) => tab.id === this.activeTab()));

  readonly isLastTab = computed(() => this.activeIndex() === this.tabs.length - 1);

  readonly statusOptions = STATUS_OPTIONS;

  /**
   * The inventory tab's live snapshot (BO-F12).
   *
   * A signal rather than a computed because it reads `FormArray.controls`, which
   * is a plain mutable array — Angular does not track it. `syncInventory` is the
   * one writer, called on every form change and once at construction.
   */
  readonly inventory = signal<InventorySnapshot>({ total: 0, threshold: 0, derived: false });

  /** The level of the total against the threshold — the same rule the list uses. */
  readonly inventoryLevel = computed(() =>
    stockLevel(this.inventory().total, this.inventory().threshold),
  );

  /**
   * Live purchase price / sale price / profit summary for the «قیمت خرید و سود»
   * tab. A signal rather than a computed because it reads the variant FormArray,
   * which is a plain mutable array Angular does not track; `syncProfit` is the
   * one writer, called on every form change and after hydrate.
   */
  readonly profit = signal<ProfitSummary>({
    salePrice: 0,
    purchasePrice: null,
    profit: null,
    percent: null,
  });

  /**
   * Persian label + pill class for `inventoryLevel` (tc 9).
   *
   * A computed, not a field: its body runs on first read, so `STOCK_LEVEL_META`
   * is initialised by then even when the bundler puts it in a shared chunk.
   */
  readonly inventoryStatus = computed(() => STOCK_LEVEL_META[this.inventoryLevel()]);

  /**
   * True while the POST is in flight (BO-F13 tc 4).
   *
   * The submit buttons bind this through `pLoading`, which sets the native
   * `disabled` — a keyboard user must not be able to fire the same create twice.
   */
  readonly submitting = signal(false);

  /**
   * The message under the form when a save failed in a way the fields cannot
   * explain (tc 5). A validation failure fills the controls instead; this is the
   * network/server case, where «تلاش دوباره» is the only useful action.
   */
  readonly saveError = signal<string | null>(null);

  /**
   * Set once the POST answered. It switches the unsaved-changes guard OFF for
   * the navigation to the edit page (tc 2) — and only for that: a failed save
   * leaves it false, so a user who typed a lot is still protected (tc 7).
   */
  private readonly saved = signal(false);

  /**
   * A getter, not a field: `SHORT_DESCRIPTION_MAX` is a runtime import shared
   * with the eager spec bundle; a field initialiser could run before that module
   * is ready (the same hazard as `TOMAN_UNIT`).
   */
  get shortDescriptionMax(): number {
    return SHORT_DESCRIPTION_MAX;
  }

  /**
   * The SEO limits, also getters for the same chunk-init reason. The hard caps
   * are the API's; the 60/155 pair only colours the counter (U-08).
   */
  get seoTitleMax(): number {
    return SEO_TITLE_MAX;
  }

  get seoDescriptionMax(): number {
    return SEO_DESCRIPTION_MAX;
  }

  /** The SERP preview's domain, without the protocol a search result never prints. */
  get siteHost(): string {
    return environment.SITE_URL.replace(/^https?:\/\//, '');
  }

  /** Trimmed code-point length — the same number the server measures (U-08). */
  seoTitleLength(): number {
    return seoLength(this.seoTitleValue());
  }

  seoDescriptionLength(): number {
    return seoLength(this.seoDescriptionValue());
  }

  /** Counter tone: green to 60, amber to 70, red past the cap. */
  seoTitleTone(): SeoLengthTone {
    return seoLengthTone(this.seoTitleLength(), SEO_TITLE_LONG, SEO_TITLE_MAX);
  }

  seoDescriptionTone(): SeoLengthTone {
    return seoLengthTone(this.seoDescriptionLength(), SEO_DESCRIPTION_LONG, SEO_DESCRIPTION_MAX);
  }

  /** The counter's colour class for the current tone. */
  seoTitleToneClass(): string {
    return SEO_TONE_CLASS[this.seoTitleTone()];
  }

  seoDescriptionToneClass(): string {
    return SEO_TONE_CLASS[this.seoDescriptionTone()];
  }

  /**
   * True past either hard cap. The save path uses it to move the user to the
   * field that blocks the save; the buttons cannot bind it, or a keyboard user
   * on another tab would meet a dead button with no explanation.
   */
  seoOverLimit(): boolean {
    return (
      this.seoTitleLength() > SEO_TITLE_MAX || this.seoDescriptionLength() > SEO_DESCRIPTION_MAX
    );
  }

  /** The two SEO inputs, focused when the save is refused for their length. */
  private readonly seoTitleField = viewChild<ElementRef<HTMLInputElement>>('seoTitleField');

  private readonly seoDescriptionField =
    viewChild<ElementRef<HTMLTextAreaElement>>('seoDescriptionField');

  /** True once the user edits the slug by hand; stops the name→slug sync. */
  private slugEdited = false;

  /**
   * A value-level dirty flag. `form.dirty` only turns on for user edits; an
   * edit page that seeds values programmatically, or a test that calls
   * `setValue`, needs the guard to see the change too.
   */
  private readonly hasChanges = signal(false);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.hasChanges.set(true);
      this.syncInventory();
      this.syncProfit();
      this.refreshSeoHealth();
    });

    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((name) => {
        if (this.slugEdited) {
          return;
        }

        this.form.controls.slug.setValue(slugify(name));
      });

    /**
     * Slug uniqueness, debounced (BO-F16).
     *
     * `switchMap` cancels the previous request, so a fast typist can never be
     * told "free" by an answer that arrived for an older value.
     */
    this.form.controls.slug.valueChanges
      .pipe(
        debounceTime(SLUG_DEBOUNCE_MS),
        distinctUntilChanged(),
        switchMap((slug) => this.verifySlug(slug)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => this.applySlugCheck(result));

    /**
     * The gallery rows point at `blob:` object URLs (BO-F11). The PAGE owns the
     * array, so the PAGE releases them: the gallery panel is an `@if`, and
     * revoking in the uploader's own destroy hook would kill live previews on
     * every tab switch. Only `blob:` strings are touched, so BO-F14's server
     * URLs pass through untouched.
     */
    this.destroyRef.onDestroy(() => {
      for (const group of this.images.controls) {
        revokeImageUrl(group);
      }
    });

    this.syncInventory();
    this.syncProfit();
    this.refreshSeoHealth();

    /**
     * Hydrate once the route hands over a product (BO-F14).
     *
     * An effect, not constructor code: `edit` is an input, so its value is set
     * by the router AFTER construction. The guard `if (product)` makes it a
     * no-op on the create route and after a failed load.
     */
    effect(() => {
      const product = this.editedProduct();

      if (product) {
        this.hydrate(product);
      }
    });
  }

  /**
   * Fill every tab from one resolved product (tc 1-4).
   *
   * TRACE — the resolver returned `GET /products/7`:
   *
   *   1. `slugEdited = true` BEFORE touching the name: a saved slug is data. If
   *      the name→slug watcher were still armed, renaming the product would
   *      silently rewrite the URL and break every existing link.
   *   2. `patchValue` fills the main tab, price, status, stock and threshold.
   *   3. `variants.clear()` then one `createVariantGroup` per row with a seed —
   *      the same factory the «افزودن» button uses, so a hydrated row and a
   *      typed row cannot drift apart.
   *   4. `images.clear()` then one `createImageGroup` per server image. These
   *      URLs are http(s), not `blob:`, so the destroy hook leaves them alone.
   *   5. `syncInventory()` recomputes the tab's total from the rows, then the
   *      form is marked pristine and `hasChanges` cleared — otherwise the
   *      unsaved-changes guard would ask before letting the user leave a page
   *      they have not edited yet.
   */
  private hydrate(product: Product): void {
    this.slugEdited = true;

    this.form.patchValue({
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      categoryId: product.categoryId,
      brandId: product.brandId ?? '',
      shortDescription: product.shortDescription,
      description: product.description,
      seoTitle: product.seoTitle ?? '',
      seoDescription: product.seoDescription ?? '',
      price: product.price,
      purchasePrice: product.purchasePrice ?? 0,
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold,
      status: product.status,
    });

    this.variants.clear();
    for (const variant of product.variants) {
      const imageUrls =
        variant.imageUrls && variant.imageUrls.length > 0
          ? variant.imageUrls
          : variant.imageUrl
            ? [variant.imageUrl]
            : [];

      this.variants.push(
        createVariantGroup(this.fb, {
          basePrice: product.price,
          seed: {
            sku: variant.sku,
            attributes: variant.attributes,
            price: variant.price,
            discountPrice: variant.discountPrice ?? null,
            stock: variant.stock,
            imageUrls,
            imageAlts: variant.imageAlts ?? [],
          },
        }),
      );
    }

    this.images.clear();
    for (const image of product.images) {
      this.images.push(
        createImageGroup(this.fb, {
          url: image.url,
          alt: image.alt,
          isPrimary: image.isPrimary,
        }),
      );
    }

    this.galleryVariantIndex.set(0);
    this.syncInventory();
    this.syncProfit();
    this.form.markAsPristine();
    this.hasChanges.set(false);
  }

  /**
   * Keep `inventory` (and the `stock` control) in step with the variant rows.
   *
   * tc 4: once a product has variants, its total is the SUM of their stock — a
   * hand-typed product-level number would contradict the rows the user is looking
   * at. Writing the sum back into `stock` with `emitEvent: false` is what makes
   * BO-F13's payload correct without a second derivation, and it cannot loop: the
   * write emits no value change, and a repeat emit would only rewrite the same
   * number.
   *
   * Zero rows means the manual field is the source of truth again, so the value
   * the user typed survives adding and deleting the first variant row.
   *
   * TRACE — the user adds two rows («SONY-BLK» stock 4, «SONY-WHT» stock 6) to a
   * form whose threshold is 5:
   *
   *   1. The second `push` emits `form.valueChanges` (once per row).
   *   2. `derived` = true, `sumVariantStock` = 4 + 6 = 10.
   *   3. `stock` is 0, so it is written to 10 with `emitEvent: false` — no second
   *      value change, no dirty flag, no loop.
   *   4. `inventory` = `{ total: 10, threshold: 5, derived: true }`; the tab shows a
   *      read-only 10, «منبع موجودی: واریانت‌ها» and the «موجود» pill.
   *   5. Deleting both rows flips `derived` back to false and leaves 10 in the
   *      editable field, which is what F13 will send.
   */
  private syncInventory(): void {
    const derived = this.variants.length > 0;
    const total = derived ? sumVariantStock(this.variants) : this.form.controls.stock.value;

    if (derived && this.form.controls.stock.value !== total) {
      this.form.controls.stock.setValue(total, { emitEvent: false });
    }

    this.inventory.set({ total, threshold: this.form.controls.lowStockThreshold.value, derived });
  }

  /** Recompute the profit summary from the purchase price and the live sale price. */
  private syncProfit(): void {
    const salePrice = siteSalePrice(this.variants, this.form.controls.price.value);

    this.profit.set(profitSummary(this.form.controls.purchasePrice.value, salePrice));
  }

  /** Re-answer the four publish questions from the current values (U-09). */
  private refreshSeoHealth(): void {
    const controls = this.form.controls;

    this.seoHealth.set(
      buildSeoHealth({
        brandId: controls.brandId.value,
        description: controls.description.value,
        seoTitle: controls.seoTitle.value,
        seoDescription: controls.seoDescription.value,
        images: [
          ...this.images.controls.map((group) => ({
            alt: String(group.get('alt')?.value ?? ''),
          })),
          ...this.variants.controls.flatMap((group) =>
            variantImageEntries(group).map((image) => ({ alt: image.alt })),
          ),
        ],
      }),
    );
  }

  /** A manual edit wins over the generated slug (tc 8). */
  onSlugInput(): void {
    this.slugEdited = true;
  }

  /**
   * Take the server's suggestion in one click (BO-F16 tc 4).
   *
   * Writing the value triggers the debounced check again, so the field ends on
   * «آزاد» instead of keeping a stale red line.
   *
   * TRACE — the field says «قبلاً استفاده شده» with `suggestion = 'sony-2'`:
   *
   *   1. The method reads the suggestion signal; with none it returns (the state
   *      is then «checking» or «free», where the button does not render).
   *   2. `slugEdited = true` — from here on the name field may not overwrite the
   *      slug, exactly as if the user had typed it.
   *   3. `setValue('sony-2')` emits `valueChanges`, the debounce waits 400 ms and
   *      `verifySlug` asks again; this time the server answers `available: true`
   *      and the amber line becomes the green one.
   */
  useSlugSuggestion(): void {
    const suggestion = this.slugSuggestion();

    if (!suggestion) {
      return;
    }

    this.slugEdited = true;
    this.form.controls.slug.setValue(suggestion);
  }

  /**
   * Copy the slug to the clipboard (tc 10).
   *
   * The clipboard API can be missing (older browsers) or blocked (a non-secure
   * context, permissions) — both reject/throw, and neither is worth an error
   * message: the slug is right there, selectable. The button just does not flip.
   */
  async copySlug(): Promise<void> {
    const slug = this.form.controls.slug.value;

    if (slug === '') {
      return;
    }

    try {
      await navigator.clipboard.writeText(slug);
      this.slugCopied.set(true);
      setTimeout(() => this.slugCopied.set(false), SLUG_COPY_FEEDBACK_MS);
    } catch {
      this.slugCopied.set(false);
    }
  }

  /** Retry the category lookup after a failed request (BO-F09 tc 9). */
  retryCategories(): void {
    this.lookups.reloadCategories();
  }

  /** Retry the brand lookup after a failed request. */
  retryBrands(): void {
    this.lookups.reloadBrands();
  }

  /**
   * Switch tabs. Moving FORWARD validates the current tab first; moving back is
   * always allowed so the user can return to a field they already touched.
   */
  selectTab(tab: ProductTabId): void {
    const next = this.tabs.findIndex((item) => item.id === tab);
    const current = this.activeIndex();

    if (next === current) {
      return;
    }

    if (next > current && !this.isTabValid(this.activeTab())) {
      this.blockTab(this.activeTab());
      return;
    }

    this.activeTab.set(tab);
  }

  next(): void {
    const index = this.activeIndex();

    if (index >= this.tabs.length - 1) {
      return;
    }

    if (!this.isTabValid(this.activeTab())) {
      this.blockTab(this.activeTab());
      return;
    }

    this.activeTab.set(this.tabs[index + 1].id);
  }

  previous(): void {
    const index = this.activeIndex();

    if (index > 0) {
      this.activeTab.set(this.tabs[index - 1].id);
    }
  }

  /**
   * Upload the picked gallery files, one by one.
   *
   * `imageFiles()` cannot be used here: it drops the alt text that belongs to
   * the same row. The file itself is the marker of a new image; a row seeded
   * from the server has a URL and no `File`.
   */
  private uploadGalleryFiles(productId: string): Observable<unknown> {
    const uploads = this.images.controls
      .map((group) => ({
        file: group.get('file')?.value,
        alt: group.get('alt')?.value,
      }))
      .filter((row): row is { file: File; alt: string } => row.file instanceof File)
      .map((row) => this.products.uploadImage(productId, row.file, String(row.alt ?? '')));

    return uploads.length === 0 ? of(null) : concat(...uploads).pipe(defaultIfEmpty(null));
  }

  /**
   * Validate, then send (BO-F13).
   *
   * TRACE — the user clicks «ذخیره محصول» on «هدفون سونی»:
   *
   *   1. `submitting()` is false, so the guard against a second click passes.
   *   2. Every control is marked touched. An invalid form moves the user to the
   *      tab that blocks it and stops here — no request, no toast about saving.
   *   3. A save that moves the product INTO `published` while the checklist has
   *      warnings asks first (U-09): the same short confirm the list uses, naming
   *      what is incomplete. «خیر» stops here — no request, and the form is
   *      exactly as the user left it. Editing a product that is already published
   *      never asks: the gate is about the transition, not about old content.
   *   4. `submitting` = true → both buttons show the spinner and are disabled.
   *   5. `toCreateProductDto(form)` builds the body (see `product-payload.ts`).
   *   6. 201 → `saved` = true, success toast, navigate to `/products/{id}/edit`.
   *      The navigation is allowed even though the form is dirty, because the
   *      guard reads `saved`.
   *   7. 422 `{ fields: { slug: ['تکراری'] } }` → the message lands on the slug
   *      control, the main tab opens (that is where the field lives), the
   *      message is also kept for the banner, and NOTHING is reset — a second
   *      click resends the same values plus the correction (tc 3/7).
   *   8. Network/500 → the interceptor has already toasted it; this sets the
   *      retry sentence and leaves the form untouched (tc 5).
   *
   * A validation failure is not toasted by the interceptor, which is why tc 3's
   * message is visible exactly once: under the field.
   */
  save(): void {
    if (this.submitting()) {
      return;
    }

    // Past a hard cap there is no request to make. Refuse where the user can see
    // it: the SEO fields are on «اطلاعات اصلی» while this button may be pressed
    // from «موجودی», so open that tab, render the message and take focus there.
    if (this.seoOverLimit()) {
      this.openSeoBlocker();
      return;
    }

    // A retry must be judged by the local rules, not by the message the previous
    // attempt left behind: a `server` error keeps the control invalid, so
    // without this a resubmit after a 422 could never leave the page (tc 7).
    this.clearServerErrors();
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      // The user may be on «اطلاعات اصلی» while the only problem is an empty
      // variants tab or a variant without an image. Move them to the tab that
      // actually blocks the save, but never skip a broken main tab to do it.
      if (this.isTabValid('main')) {
        if (
          this.variants.length === 0 ||
          this.variants.controls.some((group) => !this.variantCoreValid(group))
        ) {
          this.activeTab.set('variants');
        } else if (!this.isTabValid('gallery')) {
          this.openVariantGalleryBlocker();
        }
      }

      this.toast.info('لطفاً خطاهای فرم را برطرف کنید.');
      return;
    }

    // U-09 asks only on the way INTO published: a live product whose ordinary
    // edit still carries old warnings must not nag on every save (the contract
    // scopes the publish gate to the transition, and the list does the same).
    const publishing =
      this.form.controls.status.value === 'published' &&
      this.editedProduct()?.status !== 'published';
    const warnings = publishing ? this.publishWarnings() : [];

    if (warnings.length > 0) {
      void this.confirmPublish(warnings);
      return;
    }

    this.submit();
  }

  /**
   * U-09: ask before publishing a product the checklist still flags.
   *
   * `submitting` is raised BEFORE the await so the guard at the top of `save()`
   * keeps a second click out while the dialog is open; a cancel lowers it again,
   * which is what leaves the page exactly as the user left it.
   */
  private async confirmPublish(warnings: readonly string[]): Promise<void> {
    this.submitting.set(true);

    const confirmed = await this.confirm.confirm({
      message: `این محصول با این موارد ناقص منتشر می‌شود: ${warnings.join('، ')}. ادامه می‌دهید؟`,
      header: 'انتشار با هشدار',
      acceptLabel: 'منتشر کن',
    });

    if (!confirmed) {
      this.submitting.set(false);
      return;
    }

    this.submit();
  }

  /**
   * U-09: what the publish confirm must name — every checklist row that is not
   * ok, minus the brand. A missing brand is refused by the server with a 422 and
   * a field message; the other three publish on the admin's explicit word.
   */
  private publishWarnings(): readonly string[] {
    return this.seoHealth().flatMap((row) =>
      row.ok || row.id === 'brand' ? [] : [PUBLISH_WARNING_LABELS[row.id]],
    );
  }

  /** The request itself, after validation (and the confirm, when there was one). */
  private submit(): void {
    this.submitting.set(true);
    this.saveError.set(null);

    const editing = this.editedProduct();
    const request = editing
      ? this.products.update(editing.id, toCreateProductDto(this.form))
      : this.products.create(toCreateProductDto(this.form));

    request
      .pipe(
        // Blob previews are not URLs the server can store: upload the bytes
        // after the record exists, then keep the product as the answer. A
        // failed upload must not turn a successful save into a retry that
        // creates a duplicate, so it warns and keeps the product.
        switchMap((product) =>
          this.uploadGalleryFiles(product.id).pipe(
            catchError(() => {
              this.toast.warning('محصول ذخیره شد، اما برخی تصاویر بارگذاری نشدند.');
              return of(null);
            }),
            map(() => product),
          ),
        ),
        take(1),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (product) => {
          this.submitting.set(false);

          if (editing) {
            // Stay on the page and make the current values the new baseline: a
            // second save without changes is legal (tc 10) and leaving the page
            // must not ask about edits that are already stored (tc 7).
            this.form.markAsPristine();
            this.hasChanges.set(false);
            this.toast.success('محصول به‌روزرسانی شد.');
            return;
          }

          this.saved.set(true);
          this.toast.success('محصول با موفقیت ایجاد شد.');
          void this.router.navigate(['/products', product.id, 'edit']);
        },
        error: (error: unknown) => {
          this.submitting.set(false);

          if (error instanceof ApiError && error.isValidation) {
            this.applyServerErrors(error.fields);
            this.saveError.set(error.message);
            this.activeTab.set(this.tabOwningField(error.fields));

            return;
          }

          this.saveError.set('ارسال محصول ناموفق بود. اتصال خود را بررسی و دوباره تلاش کنید.');
        },
      });
  }

  /**
   * Refuse a save that cannot pass the local SEO caps, at the field.
   *
   * The setValue timeout is deliberate: `activeTab.set('main')` only renders the
   * panel on the next change detection, and focusing a node that does not exist
   * yet is a no-op. The toast is the message for a user whose focus is still on
   * «موجودی»; the marked controls render the exact local sentence.
   */
  private openSeoBlocker(): void {
    this.activeTab.set('main');
    this.form.controls.seoTitle.markAsTouched();
    this.form.controls.seoDescription.markAsTouched();
    this.toast.error('عنوان یا توضیح سئو از سقف مجاز بلندتر است؛ اول آن را کوتاه کنید.');

    const titleOver = this.seoTitleLength() > SEO_TITLE_MAX;

    setTimeout(() => {
      const field = titleOver ? this.seoTitleField() : this.seoDescriptionField();
      field?.nativeElement.focus();
    });
  }

  /**
   * Re-run the route's resolver after a failed load (tc 6).
   *
   * Both halves are required: `onSameUrlNavigation: 'reload'` stops the router
   * from dropping a navigation to the URL it is already on, and the route's
   * `runGuardsAndResolvers: 'always'` stops it from reusing the cached `edit`
   * data. Miss either one and the button silently does nothing.
   *
   * TRACE — the product page failed with a 500 and the user clicks «تلاش دوباره»:
   *
   *   1. `router.url` is `/products/7/edit`; `navigateByUrl` is called with it and
   *      `onSameUrlNavigation: 'reload'`, so the router does not skip it as a
   *      same-URL navigation.
   *   2. Because the route declares `runGuardsAndResolvers: 'always'`, guards and
   *      the resolver run again instead of replaying the stored `edit` value.
   *   3. The resolver's `GET /products/7` answers 200 this time → `{ product }`
   *      → `hydrate()` → the form appears. A repeat failure keeps the same block.
   */
  reload(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  /** Read by the route's CanDeactivate guard (BO-F07 tc 7). */
  hasUnsavedChanges(): boolean {
    return !this.saved() && (this.hasChanges() || this.form.dirty);
  }

  /** Covers refresh/close; the guard covers in-app navigation. */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.hasUnsavedChanges()) {
      return;
    }

    event.preventDefault();
    event.returnValue = '';
  }

  /**
   * Server field messages, kept OUTSIDE the controls (BO-F13 tc 3).
   *
   * `control.setErrors({ server: … })` alone does not survive: switching a tab
   * re-creates the panel, `formControlName` re-registers and re-validates, and
   * the marker is gone — the user sees a 422 flash and then a clean field. The
   * map is the durable copy `errorFor()` reads; each entry removes itself on the
   * control's first value change, so correcting the field clears the message
   * exactly like a local error (BO-F08 tc 10).
   */
  readonly serverMessages = signal<Readonly<Record<string, string>>>({});

  /**
   * First visible message for a field (BO-F08). `fieldError` hides it until the
   * control is touched, so an untouched form is not a wall of red (tc 9).
   *
   * The server copy wins: it is more specific than «required», and it is the one
   * that can survive a tab switch.
   */
  errorFor(field: ProductField): string | null {
    return this.serverMessages()[field] ?? fieldError(field, this.form.controls[field]);
  }

  /**
   * Map a server validation envelope onto the form (BO-F08 tc 7, BO-F13 tc 3).
   *
   * TRACE — the API answers `422 { error: { code: 'VALIDATION',
   * fields: { slug: ['این نامک قبلاً استفاده شده است.'] } } }`:
   *
   *   1. `control = form.get('slug')`; the first message is taken (the panel
   *      shows one sentence per field, not a list).
   *   2. `setErrors({ server })` keeps the F08 contract: anything that reads
   *      `control.errors` sees the key, and `ApiError.fields` is not the only
   *      copy.
   *   3. `markAsTouched()` makes the message visible without the user leaving the
   *      input (an untouched control is silent by design).
   *   4. `serverMessages` records the sentence. This is the copy that survives a
   *      tab switch: re-creating the panel re-registers `formControlName`, which
   *      re-runs validators and wipes step 2 — the map is what `errorFor()`
   *      reads first.
   *   5. The first `valueChanges` deletes the entry: correcting the value clears
   *      the message exactly like a local error (F08 tc 10), and a second
   *      `valueChanges` cannot resurrect it because the subscription is `take(1)`.
   *
   * BO-F13 calls this with `ApiError.fields`; the caller then opens the tab that
   * owns the field, so step 3 is not wasted on a hidden control.
   */
  applyServerErrors(fields: Readonly<Record<string, readonly string[]>> | undefined): void {
    if (!fields) {
      return;
    }

    for (const [name, messages] of Object.entries(fields)) {
      const control = this.form.get(name);
      const message = messages[0];

      if (!control || !message) {
        continue;
      }

      control.setErrors({ ...(control.errors ?? {}), server: message });
      control.markAsTouched();
      this.serverMessages.update((current) => ({ ...current, [name]: message }));

      // Correction clears it. `take(1)` so one edit per message; the map entry is
      // also what `errorFor` prints, and the control's own validators re-run.
      control.valueChanges.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.serverMessages.update((current) => {
          if (!(name in current)) {
            return current;
          }

          const next = { ...current };
          delete next[name];
          return next;
        });
      });
    }
  }

  private isTabValid(tab: ProductTabId): boolean {
    if (tab === 'variants') {
      return (
        this.variants.length > 0 &&
        this.variants.controls.every((group) => this.variantCoreValid(group))
      );
    }

    if (tab === 'gallery') {
      return (
        this.variants.length > 0 &&
        this.variants.controls.every((group) => {
          const images = imageArrayOf(group);

          return images !== null && images.valid;
        })
      );
    }

    return this.controlsFor(tab).every((control) => control.valid);
  }

  /**
   * The variant tab owns SKU, price, stock and attributes; images are validated
   * in the gallery tab, so a row without images must not trap the user on the
   * variants tab.
   */
  private variantCoreValid(group: AbstractControl): boolean {
    if (group.hasError('discountAbovePrice')) {
      return false;
    }

    return Object.entries((group as FormGroup).controls).every(
      ([key, control]) => key === 'imageUrls' || control.valid,
    );
  }

  private firstMissingVariantImage(): number | null {
    const index = this.variants.controls.findIndex((group) => {
      const images = imageArrayOf(group);

      return images === null || images.hasError('requiredImage');
    });

    return index >= 0 ? index : null;
  }

  private blockTab(tab: ProductTabId): void {
    this.touchTab(tab);

    if (tab === 'gallery') {
      const missing = this.firstMissingVariantImage();

      if (missing !== null) {
        this.galleryVariantIndex.set(missing);
      }
    }
  }

  private openVariantGalleryBlocker(): void {
    const missing = this.firstMissingVariantImage();

    if (missing !== null) {
      this.galleryVariantIndex.set(missing);
    }

    this.activeTab.set('gallery');
    this.touchTab('gallery');
  }

  /**
   * Ask the server whether `slug` is free, or skip when there is nothing to ask.
   *
   * Local validity comes first: an empty or malformed slug already has its own
   * red message from the validator, and asking the API about it would only add a
   * spinner beside it.
   */
  private verifySlug(slug: string): Observable<SlugCheckResult> {
    const value = slug.trim();

    if (value === '' || this.form.controls.slug.invalid) {
      return of<SlugCheckResult>({ kind: 'skip' });
    }

    this.slugStatus.set('checking');

    return this.products.checkSlug(value, this.editedProduct()?.id ?? null).pipe(
      map((check): SlugCheckResult => ({ kind: 'done', check })),
      catchError(() => of<SlugCheckResult>({ kind: 'error' })),
    );
  }

  /** Map one answer onto the two signals the template reads. */
  private applySlugCheck(result: SlugCheckResult): void {
    switch (result.kind) {
      case 'skip':
        this.slugStatus.set('idle');
        this.slugSuggestion.set(null);
        return;
      case 'error':
        this.slugStatus.set('error');
        this.slugSuggestion.set(null);
        return;
      case 'done':
        this.slugStatus.set(result.check.available ? 'free' : 'taken');
        this.slugSuggestion.set(result.check.available ? null : result.check.suggestion);
    }
  }

  /**
   * Remove the `server` key from every control, keeping the local errors.
   *
   * `applyServerErrors` writes that key, and Angular counts it as invalidity —
   * which is right while the user reads it, and wrong the moment they press save
   * again. Clearing it re-runs local validation against the current values; a
   * still-wrong field keeps its own error, and a merely server-rejected one goes
   * back to the API for another look.
   *
   * TRACE — after a 422 on the slug, the user presses «ذخیره محصول» again without
   * touching anything:
   *
   *   before: slug.errors = { server: '…قبلاً…' } → form.invalid → save() would
   *           stop at the "fix the errors" branch and never resend.
   *   visit:  the key is deleted and `setErrors(null)` runs (no local error is
   *           left on a slug that matches the pattern).
   *   after:  slug.valid again → the POST goes out a second time (tc 7).
   *
   * With the value still wrong locally (`'BAD SLUG'`), `setErrors` is followed by
   * the slug validator's own `pattern` error, so the form stays invalid and no
   * request is wasted.
   */
  private clearServerErrors(): void {
    this.serverMessages.set({});

    const visit = (control: AbstractControl): void => {
      if (control.errors && 'server' in control.errors) {
        const rest = { ...control.errors };
        delete rest['server'];
        control.setErrors(Object.keys(rest).length > 0 ? rest : null);
      }

      if (control instanceof FormGroup) {
        Object.values(control.controls).forEach((child) => visit(child as AbstractControl));
      } else if (control instanceof FormArray) {
        control.controls.forEach((child) => visit(child));
      }
    };

    visit(this.form);
  }

  /**
   * Which tab holds a field the server rejected (tc 3).
   *
   * Without this the error would land on a control the user cannot see: a slug
   * message on a hidden tab looks exactly like "nothing happened". The first
   * matching rule wins; anything unrecognised belongs to «اطلاعات اصلی», where
   * most fields live.
   */
  private tabOwningField(
    fields: Readonly<Record<string, readonly string[]>> | undefined,
  ): ProductTabId {
    const keys = Object.keys(fields ?? {});

    if (keys.some((key) => key.includes('imageUrls'))) {
      return 'gallery';
    }

    if (keys.some((key) => key.startsWith('variants'))) {
      return 'variants';
    }

    if (keys.some((key) => key.startsWith('images'))) {
      return 'gallery';
    }

    if (keys.some((key) => key === 'stock' || key === 'lowStockThreshold')) {
      return 'inventory';
    }

    if (keys.some((key) => key === 'purchasePrice')) {
      return 'purchase';
    }

    return 'main';
  }

  private touchTab(tab: ProductTabId): void {
    this.controlsFor(tab).forEach((control) => control.markAsTouched());

    if (tab === 'gallery') {
      this.variants.controls.forEach((group) => imageArrayOf(group)?.markAsTouched());
    }
  }

  private controlsFor(tab: ProductTabId): readonly AbstractControl[] {
    const controls = this.form.controls;

    switch (tab) {
      case 'main':
        return [controls.name, controls.slug, controls.categoryId, controls.price, controls.status];
      case 'variants':
        return [controls.variants];
      case 'gallery':
        return [controls.images];
      case 'inventory':
        return [controls.stock, controls.lowStockThreshold];
      case 'purchase':
        return [controls.purchasePrice];
    }
  }
}
