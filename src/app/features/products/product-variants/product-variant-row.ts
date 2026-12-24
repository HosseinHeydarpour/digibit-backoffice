// src/app/features/products/product-variants/product-variant-row.ts
//
// One variant row (BO-F10).
//
// WHY A COMPONENT PER ROW AND NOT ONE BIG TEMPLATE
// ------------------------------------------------
// A row owns a nested `FormArray` of attributes. If the editor inlined that
// markup, every attribute handler would need the row index to find the right
// group, and the editor's class would grow a second responsibility: editing one
// variant. Here the row receives its `FormGroup` and nothing else, so the
// editor only knows "add", "duplicate" and "remove".
//
// WHY THE GROUP IS AN INPUT RATHER THAN A CONTROL CONTAINER LOOKUP
// ---------------------------------------------------------------
// `[formGroup]="group()"` on the row's root gives the template a normal
// `formControlName` scope, and the attributes array resolves from it. The row
// does not need `formArrayName` + index plumbing, and it can be rendered in a
// story with a hand-built group.
//
// FOCUS AND `@for`
// ----------------
// The editor tracks the FormGroup OBJECT, not the index. Adding a row therefore
// creates one new DOM subtree and leaves the existing ones untouched, so the
// caret stays in the SKU field the user was editing (tc 9). Track by index would
// re-associate the wrong node when a row is inserted in the middle.
//
// WHY THE ROW DOES NOT DELETE ITSELF
// ----------------------------------
// Removal needs a confirmation dialog, and a dialog belongs to the editor (one
// service instance, one place to test). The row only emits `remove`; the editor
// asks, then calls `removeAt`. The same split keeps the row free of ToastService
// and makes its story trivial to mount.

import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import type { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { ApiError } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import { InputText } from 'primeng/inputtext';
import { firstValueFrom } from 'rxjs';

import { PriceInputDirective } from '../price-input.directive';
import { compressImageFile } from '../product-gallery/compress-image';
import { imageFileErrorMessage, validateImageFile } from '../product-gallery/gallery-form';
import { ProductsService } from '../services/products.service';

import {
  VARIANT_ATTRIBUTE_SUGGESTIONS,
  attributeGroupsOf,
  createAttributeGroup,
  imageArrayOf,
} from './variant-form';
import type { VariantImageArray } from './variant-form';
import {
  attributeError as attributePairError,
  variantDiscountError,
  variantImageError,
  variantImageUrlValidator,
  variantPriceError,
  variantSkuError,
  variantStockError,
} from './variant-validators';

@Component({
  selector: 'app-product-variant-row',
  imports: [
    AssetUrlPipe,
    InputText,
    ReactiveFormsModule,
    PersianDigitsPipe,
    PriceInputDirective,
    TomanPipe,
  ],
  templateUrl: './product-variant-row.html',
  // A custom element is `display: inline` until told otherwise, and the editor
  // separates rows with `space-y-*` (sibling margins), which an inline box
  // ignores — two variants rendered flush against each other.
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductVariantRow {
  /** The row's model. Owned by the editor's `FormArray`, never re-created here. */
  readonly group = input.required<FormGroup>();

  /** Zero-based position, used for labels and the `data-*` hooks. */
  readonly index = input.required<number>();

  /** The user asked to delete this row; the editor confirms and removes it. */
  readonly remove = output<void>();

  /** The user asked to copy this row; the editor inserts the copy. */
  readonly duplicate = output<void>();

  private readonly fb = inject(FormBuilder);

  private readonly products = inject(ProductsService);

  /** True while the picked images are uploading; the button stays disabled. */
  readonly uploadingImage = signal(false);

  /** A local sentence for a rejected file or a failed upload. */
  readonly imageUploadError = signal<string | null>(null);

  /**
   * A detached array returned when the group is malformed.
   *
   * A stable instance matters: returning a new `FormArray` from a getter on every
   * change detection pass would make Angular re-render the attribute list
   * forever.
   */
  private readonly emptyAttributes = new FormArray<FormGroup>([]);

  /** Same stable fallback for a malformed variant's image list. */
  private readonly emptyImages = new FormArray<FormControl<string>>([]);

  /** The nested attribute array, or an empty one for a malformed group. */
  get attributes(): FormArray<FormGroup> {
    return attributeGroupsOf(this.group()) ?? this.emptyAttributes;
  }

  get sku(): AbstractControl {
    return this.group().controls['sku'];
  }

  get price(): AbstractControl {
    return this.group().controls['price'];
  }

  get discountPrice(): AbstractControl {
    return this.group().controls['discountPrice'];
  }

  get stock(): AbstractControl {
    return this.group().controls['stock'];
  }

  get imageUrls(): VariantImageArray {
    return imageArrayOf(this.group()) ?? this.emptyImages;
  }

  /** The header subtitle: the SKU, or a placeholder while the field is empty. */
  skuLabel(): string {
    const value = this.sku.value;

    return typeof value === 'string' && value.trim() !== '' ? value.trim() : 'بدون SKU';
  }

  /** A finite number for the stock badge and the summary. */
  stockValue(): number {
    const value = Number(this.stock.value);

    return Number.isFinite(value) ? value : 0;
  }

  /** A finite number for the formatted price hint. */
  priceValue(): number {
    const value = Number(this.price.value);

    return Number.isFinite(value) ? value : 0;
  }

  /** A finite number for the formatted discount hint. */
  discountValue(): number {
    const value = Number(this.discountPrice.value);

    return Number.isFinite(value) ? value : 0;
  }

  stockLabel(): string {
    return this.stockValue() > 0 ? 'موجود' : 'ناموجود';
  }

  /**
   * The thumbnail URL for one image row, or `null` while the field is empty or
   * invalid.
   *
   * Reading the control's `invalid` prevents a broken image icon while the user
   * is halfway through typing a URL.
   */
  imagePreview(control: AbstractControl): string | null {
    const value = control.value;

    if (typeof value !== 'string' || value.trim() === '' || control.invalid) {
      return null;
    }

    return value.trim();
  }

  /** Suggestion chips whose key is not already used in THIS variant. */
  availableSuggestions(): readonly string[] {
    const used = new Set(
      this.attributes.controls.map((pair) => {
        const value = pair.get('key')?.value;

        return typeof value === 'string' ? value.trim() : '';
      }),
    );

    return VARIANT_ATTRIBUTE_SUGGESTIONS.filter((suggestion) => !used.has(suggestion));
  }

  /**
   * Add an attribute pair, optionally with the key already filled.
   *
   * TRACE — clicking «رنگ», then leaving the value empty:
   *
   *   1. `addAttribute('رنگ')` pushes `{ key: 'رنگ', value: '' }`.
   *   2. `attributePairValidator` on the pair returns `{ valueRequired: true }`.
   *   3. `attributeError(pair)` returns `null` while the pair is untouched, so
   *      the click does not paint the form red.
   *   4. The user tabs into the value input and leaves it. The control is
   *      touched, `group.touched` becomes true, and `attributeError` returns
   *      «مقدار ویژگی را وارد کنید.».
   *   5. Typing «مشکی» makes the pair valid; `variantAttributes()` will include
   *      `{ رنگ: 'مشکی' }` in the payload.
   */
  addAttribute(key = ''): void {
    this.attributes.push(createAttributeGroup(this.fb, { key }));
  }

  removeAttribute(index: number): void {
    if (index < 0 || index >= this.attributes.length) {
      return;
    }

    this.attributes.removeAt(index);
  }

  skuError(): string | null {
    return variantSkuError(this.sku);
  }

  priceError(): string | null {
    return variantPriceError(this.price);
  }

  discountError(): string | null {
    return variantDiscountError(this.group());
  }

  stockError(): string | null {
    return variantStockError(this.stock);
  }

  imageError(control: AbstractControl): string | null {
    return variantImageError(control);
  }

  /** Add an empty URL row; the operator can paste a CDN path into it. */
  addImage(): void {
    this.imageUrls.push(this.fb.nonNullable.control('', variantImageUrlValidator));
    this.imageUrls.markAsDirty();
    this.imageUrls.markAsTouched();
  }

  removeImage(index: number): void {
    if (index < 0 || index >= this.imageUrls.length) {
      return;
    }

    this.imageUrls.removeAt(index);
    this.imageUrls.markAsDirty();
  }

  /**
   * Picks one or more files, compresses each, uploads them to `/media` and
   * appends the returned URLs as image rows.
   *
   * The URL fields stay: an operator who already has a CDN URL can still paste
   * it, and the no-JS path never depended on a picker. The server owns the real
   * type/size limits; `validateImageFile` only catches the obvious rejections
   * before the upload.
   */
  async uploadImages(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    if (files.length === 0 || this.uploadingImage()) {
      return;
    }

    this.imageUploadError.set(null);
    this.uploadingImage.set(true);

    try {
      for (const file of files) {
        const validation = validateImageFile(file);

        if (validation !== null) {
          this.imageUploadError.set(imageFileErrorMessage(file, validation));
          continue;
        }

        const stored = await compressImageFile(file);
        const url = await firstValueFrom(this.products.uploadMedia(stored, 'product'));
        this.imageUrls.push(this.fb.nonNullable.control(url, variantImageUrlValidator));
        this.imageUrls.markAsDirty();
        this.imageUrls.markAsTouched();
      }
    } catch (error: unknown) {
      this.imageUploadError.set(
        error instanceof ApiError ? error.message : 'بارگذاری تصویر واریانت ناموفق بود.',
      );
    } finally {
      this.uploadingImage.set(false);
      input.value = '';
    }
  }

  attributeError(pair: AbstractControl): string | null {
    return attributePairError(pair);
  }
}
