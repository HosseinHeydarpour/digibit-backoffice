import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import { FormField } from '@shared/components/form-field/form-field';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import { slugify } from '@shared/utils/slugify';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { of, switchMap, take, map } from 'rxjs';

import {
  createConditionGroup,
  createConditionsArray,
  hasConditionError,
  toConditions,
  type ConditionForm,
} from '../collection-conditions';
import { CollectionConditions } from '../collection-conditions/collection-conditions';
import { CollectionProductPicker } from '../collection-product-picker/collection-product-picker';
import type {
  Collection,
  CollectionInput,
  CollectionMatch,
  CollectionProduct,
  CollectionSort,
  CollectionType,
} from '../models/collection.model';
import { CollectionsService } from '../services/collections.service';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const requiredName: ValidatorFn = (control) =>
  String(control.value ?? '').trim() === '' ? { required: true } : null;

const slugRule: ValidatorFn = (control) => {
  const value = String(control.value ?? '').trim();

  if (value === '') {
    return { required: true };
  }

  return SLUG_PATTERN.test(value) ? null : { pattern: true };
};

/**
 * The create/edit collection form (BO-CL-04..08).
 *
 * One dialog, two modes: `collection = null` creates, a record edits. The type
 * is locked after creation because BE-CL-03 forbids changing it — a manual
 * collection has items, an automatic one has conditions, and flipping the type
 * would leave one of the two payloads meaningless.
 *
 * The dialog performs the whole transaction: write the collection, then, for a
 * manual one, send the ordered items. Cancel writes nothing.
 */
@Component({
  selector: 'app-collection-dialog',
  imports: [
    ReactiveFormsModule,
    FormField,
    LoadingDirective,
    CollectionConditions,
    CollectionProductPicker,
    ButtonDirective,
    InputText,
    Select,
    ToggleSwitch,
  ],
  templateUrl: './collection-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionDialog {
  private readonly collections = inject(CollectionsService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly collection = input<Collection | null>(null);

  readonly savingChange = output<boolean>();

  readonly saved = output<Collection>();

  readonly cancelled = output<void>();

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly conditionsError = signal<string | null>(null);

  readonly type = signal<CollectionType>('manual');

  readonly selected = signal<readonly CollectionProduct[]>([]);

  readonly form = this.fb.nonNullable.group({
    name: ['', [requiredName, Validators.maxLength(80)]],
    slug: ['', slugRule],
    type: ['manual' as CollectionType],
    isActive: [true],
    match: ['all' as CollectionMatch],
    sort: ['newest' as CollectionSort],
  });

  readonly conditions: FormArray<ConditionForm> = createConditionsArray();

  readonly isEdit = computed(() => this.collection() !== null);

  private readonly serverErrors = signal<Readonly<Record<string, string>>>({});

  private slugEdited = false;

  constructor() {
    effect(() => {
      const collection = this.collection();
      this.slugEdited = collection !== null;
      this.type.set(collection?.type ?? 'manual');
      this.form.reset({
        name: collection?.name ?? '',
        slug: collection?.slug ?? '',
        type: collection?.type ?? 'manual',
        isActive: collection?.isActive ?? true,
        match: collection?.match ?? 'all',
        sort: collection?.sort ?? 'newest',
      });

      if (collection !== null) {
        this.form.controls.type.disable({ emitEvent: false });
      } else {
        this.form.controls.type.enable({ emitEvent: false });
      }

      this.conditions.clear();

      for (const condition of collection?.type === 'automatic' ? collection.conditions : []) {
        this.conditions.push(createConditionGroup(condition));
      }

      this.selected.set(
        (collection?.items ?? []).map((item) => ({
          id: item.productId,
          name: item.name,
          price: item.price ?? 0,
          status: item.status ?? 'published',
        })),
      );
      this.serverErrors.set({});
      this.saveError.set(null);
      this.conditionsError.set(null);
    });

    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((name) => {
        if (!this.slugEdited) {
          this.form.controls.slug.setValue(slugify(name));
        }
      });
  }

  get typeOptions(): { label: string; value: CollectionType }[] {
    return [
      { label: 'دستی — انتخاب محصولات با ترتیب', value: 'manual' },
      { label: 'خودکار — بر اساس شرط‌ها', value: 'automatic' },
    ];
  }

  get sortOptions(): { label: string; value: CollectionSort }[] {
    return [
      { label: 'جدیدترین', value: 'newest' },
      { label: 'ارزان‌ترین', value: 'priceAsc' },
      { label: 'گران‌ترین', value: 'priceDesc' },
    ];
  }

  onSlugInput(): void {
    this.slugEdited = true;
  }

  onTypeChange(type: CollectionType): void {
    this.type.set(type);
    this.conditionsError.set(null);
  }

  errorFor(field: 'name' | 'slug'): string | null {
    const server = this.serverErrors()[field];

    if (server) {
      return server;
    }

    const control = this.form.controls[field];

    if (!control.touched || !control.errors) {
      return null;
    }

    if (control.errors['required']) {
      return field === 'name' ? 'نام کالکشن الزامی است.' : 'نامک (slug) الزامی است.';
    }

    if (control.errors['maxlength']) {
      return 'نام کالکشن حداکثر ۸۰ کاراکتر است.';
    }

    return 'فقط حروف انگلیسی، عدد و خط تیره مجاز است.';
  }

  /** Validate → write → (manual) items → emit. A validation failure keeps everything. */
  save(): void {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.serverErrors.set({});
    this.saveError.set(null);
    this.conditionsError.set(null);

    if (this.form.invalid) {
      return;
    }

    if (this.type() === 'automatic') {
      this.conditions.markAllAsTouched();

      if (this.conditions.length === 0) {
        this.conditionsError.set('برای کالکشن خودکار حداقل یک شرط لازم است.');
        return;
      }

      if (hasConditionError(this.conditions)) {
        this.conditionsError.set('شرط‌های ناقص یا نامعتبر را درست کن.');
        return;
      }
    }

    this.setSaving(true);

    const input = this.buildInput();
    const editing = this.collection();
    const request = editing
      ? this.collections.update(editing.id, input)
      : this.collections.create(input);

    request
      .pipe(
        switchMap((written) =>
          this.type() === 'manual'
            ? this.collections
                .setItems(
                  written.id,
                  this.selected().map((item) => item.id),
                )
                .pipe(map(() => written))
            : of(written),
        ),
        take(1),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (written) => {
          this.setSaving(false);
          this.saved.emit(written);
        },
        error: (error: unknown) => {
          this.setSaving(false);
          this.applyServerErrors(error);
          this.saveError.set(
            error instanceof ApiError ? error.message : 'ذخیرهٔ کالکشن ناموفق بود. دوباره تلاش کن.',
          );
        },
      });
  }

  cancel(): void {
    if (this.saving()) {
      return;
    }

    this.cancelled.emit();
  }

  private buildInput(): CollectionInput {
    const value = this.form.getRawValue();
    const automatic = this.type() === 'automatic';

    return {
      name: value.name.trim(),
      slug: value.slug.trim(),
      type: this.type(),
      match: automatic ? value.match : 'all',
      sort: automatic ? value.sort : 'manual',
      isActive: value.isActive,
      conditions: automatic ? toConditions(this.conditions) : [],
    };
  }

  private setSaving(value: boolean): void {
    this.saving.set(value);
    this.savingChange.emit(value);
  }

  private applyServerErrors(error: unknown): void {
    if (!(error instanceof ApiError) || !error.isValidation || !error.fields) {
      return;
    }

    const messages: Record<string, string> = {};

    for (const [path, list] of Object.entries(error.fields)) {
      const field = path.split('.').at(-1) ?? path;
      const message = list[0];

      if (message === undefined) {
        continue;
      }

      messages[field] = message;
      this.form.get(path)?.markAsTouched();
    }

    this.serverErrors.set(messages);
  }
}
