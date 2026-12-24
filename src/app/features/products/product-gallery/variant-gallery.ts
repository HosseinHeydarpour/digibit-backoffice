// src/app/features/products/product-gallery/variant-gallery.ts
//
// Per-variant image manager shown in the product form's gallery tab. The page
// owns the variant FormArray; this component edits each variant's imageUrls
// list. Every variant needs at least one image, and the variant's first image is
// its main photo on the storefront.

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import type { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import { ApiError } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { PersianDigitsPipe, formatDigits } from '@shared/pipes/persian-digits.pipe';
import { Dialog } from 'primeng/dialog';
import { firstValueFrom } from 'rxjs';

import { imageArrayOf, variantImageUrls } from '../product-variants/variant-form';
import {
  variantImageRequiredError,
  variantImageUrlValidator,
} from '../product-variants/variant-validators';
import { ProductsService } from '../services/products.service';

import { compressImageFile } from './compress-image';
import { imageFileErrorMessage, validateImageFile } from './gallery-form';

@Component({
  selector: 'app-product-variant-gallery',
  imports: [AssetUrlPipe, Dialog, PersianDigitsPipe, ReactiveFormsModule],
  templateUrl: './variant-gallery.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductVariantGallery implements OnInit {
  /** The page-owned variants array; each group carries an `imageUrls` FormArray. */
  readonly variants = input.required<FormArray<FormGroup>>();

  /** Selected variant index; defaults to the first variant (variant 1). */
  readonly selectedIndex = model(0);

  /** Asks the page to open the variants tab when there is no row to manage yet. */
  readonly goToVariants = output<void>();

  private readonly fb = inject(FormBuilder);

  private readonly products = inject(ProductsService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly version = signal(0);

  readonly uploading = signal(false);

  readonly uploadError = signal<string | null>(null);

  /** Full-size preview dialog state; closed until an image card is clicked. */
  readonly lightboxOpen = signal(false);

  readonly lightboxIndex = signal(0);

  /** A fresh row list, recomputed after every mutation in the variants array. */
  readonly rows = computed<FormGroup[]>(() => {
    this.version();
    return [...this.variants().controls];
  });

  /** Clamped selected index, so removing the selected row lands on the first row. */
  readonly activeIndex = computed(() => {
    const count = this.rows().length;
    const selected = this.selectedIndex();

    return selected >= 0 && selected < count ? selected : 0;
  });

  readonly selectedGroup = computed<FormGroup | null>(
    () => this.rows()[this.activeIndex()] ?? null,
  );

  readonly selectedImages = computed<FormControl<string>[]>(() => {
    this.version();
    const group = this.selectedGroup();
    const images = group ? imageArrayOf(group) : null;

    return images ? [...images.controls] : [];
  });

  readonly lightboxImage = computed<string | null>(() => {
    const image = this.selectedImages()[this.lightboxIndex()];

    return image ? this.previewUrl(image) : null;
  });

  readonly lightboxHeader = computed<string>(() => {
    const total = this.selectedImages().length;
    const position = total > 0 ? Math.min(this.lightboxIndex(), total - 1) : 0;

    return `تصویر ${formatDigits(position + 1)} ${this.variantLabel(this.activeIndex())}`;
  });

  ngOnInit(): void {
    this.variants()
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.version.update((value) => value + 1));
  }

  selectVariant(index: number): void {
    if (index < 0 || index >= this.rows().length) {
      return;
    }

    this.selectedIndex.set(index);
    this.uploadError.set(null);
    this.lightboxOpen.set(false);
  }

  openLightbox(index: number): void {
    if (index < 0 || index >= this.selectedImages().length) {
      return;
    }

    this.lightboxIndex.set(index);
    this.lightboxOpen.set(true);
  }

  stepLightbox(direction: number): void {
    const total = this.selectedImages().length;

    if (total < 2) {
      return;
    }

    this.lightboxIndex.update((index) => (((index + direction) % total) + total) % total);
  }

  skuLabel(group: FormGroup): string {
    const sku = group.get('sku')?.value;

    return typeof sku === 'string' ? sku.trim() : '';
  }

  variantLabel(index: number): string {
    return `واریانت ${formatDigits(index + 1)}`;
  }

  imageAlt(position: number): string {
    return `${this.variantLabel(this.activeIndex())} - تصویر ${formatDigits(position + 1)}`;
  }

  hasImages(group: FormGroup): boolean {
    return variantImageUrls(group).length > 0;
  }

  imageRequiredMessage(group: FormGroup | null): string | null {
    return variantImageRequiredError(group);
  }

  previewUrl(control: AbstractControl): string | null {
    const value = control.value;

    if (typeof value !== 'string' || value.trim() === '' || control.invalid) {
      return null;
    }

    return value.trim();
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    void this.addFiles(input.files);
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    void this.addFiles(event.dataTransfer?.files ?? null);
  }

  /**
   * Validate, compress and upload every picked file into the selected variant.
   * A rejected file never becomes a row; accepted siblings still upload.
   */
  async addFiles(fileList: FileList | readonly File[] | null): Promise<void> {
    const files = Array.from(fileList ?? []);
    const group = this.selectedGroup();
    const images = group ? imageArrayOf(group) : null;

    if (files.length === 0 || !group || !images || this.uploading()) {
      return;
    }

    const errors: string[] = [];
    const accepted: File[] = [];

    for (const file of files) {
      const error = validateImageFile(file);

      if (error === null) {
        accepted.push(file);
      } else {
        errors.push(imageFileErrorMessage(file, error));
      }
    }

    this.uploadError.set(errors.length > 0 ? errors.join(' ') : null);

    if (accepted.length === 0) {
      return;
    }

    this.uploading.set(true);

    try {
      for (const file of accepted) {
        const stored = await compressImageFile(file);
        const url = await firstValueFrom(this.products.uploadMedia(stored, 'product'));
        const target = imageArrayOf(group);

        if (!target) {
          break;
        }

        target.push(this.fb.nonNullable.control(url, variantImageUrlValidator));
        target.markAsDirty();
        target.markAsTouched();
      }
    } catch (error: unknown) {
      this.uploadError.set(
        error instanceof ApiError ? error.message : 'بارگذاری تصویر واریانت ناموفق بود.',
      );
    } finally {
      this.uploading.set(false);
    }
  }

  removeImage(index: number): void {
    const group = this.selectedGroup();
    const images = group ? imageArrayOf(group) : null;

    if (!images || index < 0 || index >= images.length) {
      return;
    }

    images.removeAt(index);
    images.markAsDirty();
    images.markAsTouched();
  }
}
