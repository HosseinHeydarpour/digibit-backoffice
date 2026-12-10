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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import { FormField } from '@shared/components/form-field/form-field';
import { JalaliDatepicker } from '@shared/components/jalali-datepicker/jalali-datepicker';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { EntityId, SelectOption } from '@shared/models';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { take } from 'rxjs';

import type {
  Promotion,
  PromotionAppliesTo,
  PromotionCollectionOption,
  PromotionInput,
  PromotionKind,
} from '../models/promotion.model';
import { toDateInput, toEndOfDay, toStartOfDay } from '../promotion-status';
import { PromotionsService } from '../services/promotions.service';

const requiredName: ValidatorFn = (control) =>
  String(control.value ?? '').trim() === '' ? { required: true } : null;

/**
 * The create/edit promotion form (BO-PR-04, BO-PR-05).
 *
 * One form, two scopes: «همهٔ محصولات» needs no picker, while «کالکشن‌ها» needs
 * at least one active collection. The date controls hold Gregorian
 * `YYYY-MM-DD`; the payload sends start-of-day and end-of-day millis, so the
 * last day is inclusive. A save never blocks on an overlap warning — the server
 * applies the best single discount and the list informs the admin.
 */
@Component({
  selector: 'app-promotion-form',
  imports: [
    ReactiveFormsModule,
    FormField,
    JalaliDatepicker,
    LoadingDirective,
    ButtonDirective,
    InputNumber,
    InputText,
    MultiSelect,
    Select,
    ToggleSwitch,
  ],
  templateUrl: './promotion-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromotionForm {
  private readonly promotions = inject(PromotionsService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly promotion = input<Promotion | null>(null);

  readonly savingChange = output<boolean>();

  readonly saved = output<Promotion>();

  readonly cancelled = output<void>();

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly collectionsError = signal<string | null>(null);

  readonly kind = signal<PromotionKind>('percentage');

  readonly appliesTo = signal<PromotionAppliesTo>('all');

  readonly collectionOptions = signal<SelectOption<EntityId>[]>([]);

  readonly collectionsLoading = signal(true);

  readonly collectionsFailed = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [requiredName, Validators.maxLength(80)]],
    kind: ['percentage' as PromotionKind],
    value: [10, [Validators.required, Validators.min(1), Validators.max(100)]],
    appliesTo: ['all' as PromotionAppliesTo],
    startsAt: [null as string | null],
    endsAt: [null as string | null],
    isActive: [true],
    collectionIds: [[] as EntityId[]],
  });

  readonly isEdit = computed(() => this.promotion() !== null);

  /** A method, not a computed: the date controls are not signals. */
  dateError(): string | null {
    const startsAt = this.form.controls.startsAt.value;
    const endsAt = this.form.controls.endsAt.value;

    return startsAt !== null && endsAt !== null && startsAt > endsAt
      ? 'تاریخ شروع باید قبل از تاریخ پایان باشد.'
      : null;
  }

  private readonly serverErrors = signal<Readonly<Record<string, string>>>({});

  constructor() {
    this.loadCollections();

    effect(() => {
      const promotion = this.promotion();
      const kind = promotion?.kind ?? 'percentage';
      const appliesTo = promotion?.appliesTo ?? 'all';

      this.kind.set(kind);
      this.appliesTo.set(appliesTo);
      this.form.reset({
        name: promotion?.name ?? '',
        kind,
        value: promotion?.value ?? 10,
        appliesTo,
        startsAt: toDateInput(promotion?.startsAt),
        endsAt: toDateInput(promotion?.endsAt),
        isActive: promotion?.isActive ?? true,
        collectionIds: [...(promotion?.collectionIds ?? [])],
      });
      this.applyValueValidators(kind);
      this.serverErrors.set({});
      this.saveError.set(null);
      this.collectionsError.set(null);
    });
  }

  get kindOptions(): SelectOption<PromotionKind>[] {
    return [
      { label: 'درصدی', value: 'percentage' },
      { label: 'مبلغی (تومان)', value: 'fixed' },
    ];
  }

  get scopeOptions(): SelectOption<PromotionAppliesTo>[] {
    return [
      { label: 'همهٔ محصولات', value: 'all' },
      { label: 'کالکشن‌های انتخاب‌شده', value: 'collections' },
    ];
  }

  onKindChange(kind: PromotionKind): void {
    this.kind.set(kind);
    this.applyValueValidators(kind);
  }

  onScopeChange(appliesTo: PromotionAppliesTo): void {
    this.appliesTo.set(appliesTo);
    this.collectionsError.set(null);
  }

  loadCollections(): void {
    this.collectionsLoading.set(true);
    this.collectionsFailed.set(false);

    this.promotions.activeCollections().subscribe({
      next: (rows: readonly PromotionCollectionOption[]) => {
        this.collectionOptions.set(
          rows.map((row) => ({
            label: `${row.name} (${row.type === 'manual' ? 'دستی' : 'خودکار'})`,
            value: row.id,
          })),
        );
        this.collectionsLoading.set(false);
      },
      error: () => {
        this.collectionsFailed.set(true);
        this.collectionsLoading.set(false);
      },
    });
  }

  errorFor(field: 'name' | 'value'): string | null {
    const server = this.serverErrors()[field];

    if (server) {
      return server;
    }

    const control = this.form.controls[field];

    if (!control.touched || !control.errors) {
      return null;
    }

    if (field === 'name') {
      return control.errors['required']
        ? 'نام تخفیف الزامی است.'
        : 'نام تخفیف حداکثر ۸۰ کاراکتر است.';
    }

    return this.kind() === 'percentage'
      ? 'درصد باید بین ۱ تا ۱۰۰ باشد.'
      : 'مبلغ باید بزرگ‌تر از صفر باشد.';
  }

  save(): void {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.serverErrors.set({});
    this.saveError.set(null);
    this.collectionsError.set(null);

    if (this.form.invalid) {
      return;
    }

    if (this.dateError() !== null) {
      return;
    }

    if (this.appliesTo() === 'collections' && this.form.controls.collectionIds.value.length === 0) {
      this.collectionsError.set('برای دامنهٔ «کالکشن‌ها» حداقل یک کالکشن انتخاب کن.');
      return;
    }

    this.setSaving(true);

    const value = this.form.getRawValue();
    const input: PromotionInput = {
      name: value.name.trim(),
      kind: this.kind(),
      value: Number(value.value),
      appliesTo: this.appliesTo(),
      startsAt: toStartOfDay(value.startsAt),
      endsAt: toEndOfDay(value.endsAt),
      isActive: value.isActive,
      collectionIds: this.appliesTo() === 'collections' ? value.collectionIds : [],
    };

    const editing = this.promotion();
    const request = editing
      ? this.promotions.update(editing.id, input)
      : this.promotions.create(input);

    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (promotion) => {
        this.setSaving(false);
        this.saved.emit(promotion);
      },
      error: (error: unknown) => {
        this.setSaving(false);
        this.applyServerErrors(error);
        this.saveError.set(
          error instanceof ApiError ? error.message : 'ذخیرهٔ تخفیف ناموفق بود. دوباره تلاش کن.',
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

  private applyValueValidators(kind: PromotionKind): void {
    const control = this.form.controls.value;

    control.setValidators(
      kind === 'percentage'
        ? [Validators.required, Validators.min(1), Validators.max(100)]
        : [Validators.required, Validators.min(1)],
    );
    control.updateValueAndValidity({ emitEvent: false });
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

      if (field === 'collections' || field === 'collectionIds') {
        this.collectionsError.set(message);
        continue;
      }

      messages[field] = message;
      this.form.get(path)?.markAsTouched();
    }

    this.serverErrors.set(messages);
  }
}
