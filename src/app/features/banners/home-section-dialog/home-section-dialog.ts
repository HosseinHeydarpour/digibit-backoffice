import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { SimpleChanges } from '@angular/core';
import type { AbstractControl, ValidationErrors } from '@angular/forms';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField } from '@shared/components/form-field/form-field';
import type { EntityId, SelectOption } from '@shared/models';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';

import { newSectionId } from '../home-layout';
import type { CarouselSource, HomeSection } from '../models/home-section.model';
import type { BrandLookupRow, CategoryLookupRow } from '../models/section-lookup.model';
import { buildBrandOptions, buildCategoryOptions } from '../section-lookup';
import { SectionLookupService } from '../services/section-lookup.service';

/** A title of only spaces is not a title. */
function requiredText(control: AbstractControl): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.trim().length > 0
    ? null
    : { requiredText: true };
}

/**
 * The carousel create/edit form (BO-L35).
 *
 * The dialog edits the LOCAL section only: `saved` hands a `HomeSection` with a
 * `new-…` id to the list, and the list's one save bar sends the whole layout.
 * That is why there is no HTTP call here.
 *
 * The category/brand selects are source-dependent: switching the source clears
 * the other id and installs `required` only on the visible one, so a hidden
 * control cannot silently block the form.
 */
@Component({
  selector: 'app-home-section-dialog',
  imports: [ReactiveFormsModule, FormField, ButtonDirective, InputText, InputNumber, Select],
  templateUrl: './home-section-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeSectionDialog implements OnChanges {
  private readonly lookup = inject(SectionLookupService);

  /** `null` = create; a row = edit. */
  readonly section = input<HomeSection | null>(null);

  readonly saved = output<HomeSection>();

  readonly cancelled = output<void>();

  readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [requiredText, Validators.maxLength(60)],
    }),
    source: new FormControl<CarouselSource>('newest', { nonNullable: true }),
    categoryId: new FormControl<EntityId | null>(null),
    brandId: new FormControl<EntityId | null>(null),
    count: new FormControl(8, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(4), Validators.max(12)],
    }),
  });

  readonly categories = signal<SelectOption<EntityId>[]>([]);

  readonly brands = signal<SelectOption<EntityId>[]>([]);

  readonly categoriesLoading = signal(true);

  readonly brandsLoading = signal(true);

  readonly categoriesError = signal(false);

  readonly brandsError = signal(false);

  constructor() {
    this.loadCategories();
    this.loadBrands();
    this.applySourceValidators(this.form.controls.source.value);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['section']) {
      return;
    }

    const section = this.section();

    if (section === null) {
      return;
    }

    const source = section.config?.source ?? 'newest';

    this.form.reset({
      title: section.title ?? '',
      source,
      categoryId: section.config?.categoryId ?? null,
      brandId: section.config?.brandId ?? null,
      count: section.config?.count ?? 8,
    });
    this.applySourceValidators(source);
  }

  get sourceOptions(): SelectOption<CarouselSource>[] {
    return [
      { label: 'جدیدترین محصولات', value: 'newest' },
      { label: 'محبوب‌ترین محصولات', value: 'popular' },
      { label: 'یک دسته', value: 'category' },
      { label: 'یک برند', value: 'brand' },
    ];
  }

  loadCategories(): void {
    this.categoriesLoading.set(true);
    this.categoriesError.set(false);

    this.lookup.categories().subscribe({
      next: (rows: CategoryLookupRow[]) => {
        this.categories.set(buildCategoryOptions(rows));
        this.categoriesLoading.set(false);
      },
      error: () => {
        this.categoriesError.set(true);
        this.categoriesLoading.set(false);
      },
    });
  }

  loadBrands(): void {
    this.brandsLoading.set(true);
    this.brandsError.set(false);

    this.lookup.brands().subscribe({
      next: (rows: BrandLookupRow[]) => {
        this.brands.set(buildBrandOptions(rows));
        this.brandsLoading.set(false);
      },
      error: () => {
        this.brandsError.set(true);
        this.brandsLoading.set(false);
      },
    });
  }

  onSourceChange(source: CarouselSource): void {
    if (source !== 'category') {
      this.form.controls.categoryId.setValue(null);
    }

    if (source !== 'brand') {
      this.form.controls.brandId.setValue(null);
    }

    this.applySourceValidators(source);
  }

  /** A server-free form, so a message is only about what the user can fix. */
  fieldError(name: string): string | null {
    const control = this.form.get(name);

    if (!control?.touched) {
      return null;
    }

    const errors = control.errors ?? {};

    if (name === 'title' && (errors['requiredText'] || errors['required'])) {
      return 'عنوان را وارد کن.';
    }

    if (name === 'title' && errors['maxlength']) {
      return 'عنوان حداکثر ۶۰ کاراکتر است.';
    }

    if (name === 'categoryId' && errors['required']) {
      return 'دستهٔ منبع را انتخاب کن.';
    }

    if (name === 'brandId' && errors['required']) {
      return 'برند منبع را انتخاب کن.';
    }

    if (name === 'count' && (errors['required'] || errors['min'] || errors['max'])) {
      return 'تعداد باید بین ۴ تا ۱۲ باشد.';
    }

    return null;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const current = this.section();
    const section: HomeSection = {
      id: current?.id ?? newSectionId(),
      type: 'product-carousel',
      title: value.title.trim(),
      isVisible: current?.isVisible ?? true,
      order: current?.order ?? 0,
      config: {
        source: value.source,
        categoryId: value.source === 'category' ? value.categoryId : null,
        brandId: value.source === 'brand' ? value.brandId : null,
        count: Number(value.count) || 0,
      },
    };

    this.saved.emit(section);
  }

  cancel(): void {
    this.cancelled.emit();
  }

  private applySourceValidators(source: CarouselSource): void {
    const category = this.form.controls.categoryId;
    const brand = this.form.controls.brandId;

    category.setValidators(source === 'category' ? [Validators.required] : []);
    brand.setValidators(source === 'brand' ? [Validators.required] : []);
    category.updateValueAndValidity({ emitEvent: false });
    brand.updateValueAndValidity({ emitEvent: false });
  }
}
