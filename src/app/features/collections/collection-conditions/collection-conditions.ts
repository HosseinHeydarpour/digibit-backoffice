import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { FormArray } from '@angular/forms';
import { FormField } from '@shared/components/form-field/form-field';
import { JalaliDatepicker } from '@shared/components/jalali-datepicker/jalali-datepicker';
import type { EntityId, SelectOption } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Subject, catchError, debounceTime, finalize, of, switchMap } from 'rxjs';

import {
  CONDITION_FIELDS,
  FIELD_OPTIONS,
  OPERATOR_LABELS,
  STATUS_OPTIONS,
  conditionError,
  createConditionGroup,
  describeMatch,
  hasConditionError,
  isBetween,
  resetConditionForField,
  resetConditionForOperator,
  toConditions,
  type ConditionForm,
} from '../collection-conditions';
import { buildCollectionBrandOptions, buildCollectionCategoryOptions } from '../collection-lookup';
import type {
  CollectionMatch,
  CollectionPreview,
  CollectionConditionField,
} from '../models/collection.model';
import { CollectionLookupService } from '../services/collection-lookup.service';
import { CollectionsService } from '../services/collections.service';

/**
 * The automatic collection builder (BO-CL-07, BO-CL-08).
 *
 * The dialog owns the `FormArray`; this component renders it, keeps the
 * field/operator pair legal and asks the server for a preview. A preview is
 * read-only: it answers how many products match and ten samples, and never
 * writes a collection.
 */
@Component({
  selector: 'app-collection-conditions',
  imports: [
    ReactiveFormsModule,
    FormField,
    JalaliDatepicker,
    ButtonDirective,
    InputText,
    Select,
    PersianDigitsPipe,
  ],
  templateUrl: './collection-conditions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionConditions implements OnInit {
  private readonly collections = inject(CollectionsService);
  private readonly lookup = inject(CollectionLookupService);
  private readonly destroyRef = inject(DestroyRef);

  readonly conditions = input.required<FormArray<ConditionForm>>();

  readonly match = input.required<FormControl<CollectionMatch>>();

  readonly canManage = input(true);

  readonly brands = signal<SelectOption<EntityId>[]>([]);

  readonly categories = signal<SelectOption<EntityId>[]>([]);

  readonly lookupsFailed = signal(false);

  readonly preview = signal<CollectionPreview | null>(null);

  readonly previewing = signal(false);

  readonly previewError = signal<string | null>(null);

  /** Bumped whenever the user changes a condition; one request per pause. */
  private readonly preview$ = new Subject<void>();

  readonly matchOptions: SelectOption<CollectionMatch>[] = [
    { label: describeMatch('all'), value: 'all' },
    { label: describeMatch('any'), value: 'any' },
  ];

  get fieldOptions(): SelectOption<CollectionConditionField>[] {
    return [...FIELD_OPTIONS];
  }

  get operatorOptions(): SelectOption<string>[] {
    return Object.entries(OPERATOR_LABELS).map(([value, label]) => ({ label, value }));
  }

  constructor() {
    this.loadLookups();
  }

  ngOnInit(): void {
    this.conditions()
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.preview$.next());

    this.match()
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.preview$.next());

    this.preview$
      .pipe(
        debounceTime(500),
        switchMap(() => this.requestPreview()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((answer) => {
        this.preview.set(answer);
        this.previewing.set(false);
      });
  }

  fieldMeta(group: ConditionForm) {
    return CONDITION_FIELDS[group.controls.field.value];
  }

  operatorOptionsFor(group: ConditionForm): SelectOption<string>[] {
    return CONDITION_FIELDS[group.controls.field.value].operators.map((operator) => ({
      label: OPERATOR_LABELS[operator],
      value: operator,
    }));
  }

  valueOptions(field: CollectionConditionField): SelectOption<string>[] {
    if (field === 'brand') {
      return this.brands();
    }

    if (field === 'category') {
      return this.categories();
    }

    if (field === 'status') {
      return [...STATUS_OPTIONS];
    }

    return [];
  }

  onFieldChange(group: ConditionForm): void {
    resetConditionForField(group);
    this.preview$.next();
  }

  onOperatorChange(group: ConditionForm): void {
    resetConditionForOperator(group);
    this.preview$.next();
  }

  addCondition(): void {
    if (!this.canManage()) {
      return;
    }

    this.conditions().push(createConditionGroup());
  }

  removeCondition(index: number): void {
    if (!this.canManage()) {
      return;
    }

    this.conditions().removeAt(index);
    this.preview$.next();
  }

  /** The dialog calls this before submit; `true` means every row is sendable. */
  validate(): boolean {
    this.conditions().markAllAsTouched();

    if (this.conditions().length === 0 || hasConditionError(this.conditions())) {
      return false;
    }

    return true;
  }

  /** A manual retry is the same debounced path, so a double click is one call. */
  requestPreviewNow(): void {
    this.preview$.next();
  }

  rowError(group: ConditionForm): string | null {
    const touched =
      group.controls.value.touched ||
      group.controls.value2.touched ||
      group.controls.operator.touched;

    return touched ? conditionError(group) : null;
  }

  protected between(group: ConditionForm): boolean {
    return isBetween(group);
  }

  private loadLookups(): void {
    this.lookup.categories().subscribe({
      next: (rows) => this.categories.set(buildCollectionCategoryOptions(rows)),
      error: () => this.lookupsFailed.set(true),
    });

    this.lookup.brands().subscribe({
      next: (rows) => this.brands.set(buildCollectionBrandOptions(rows)),
      error: () => this.lookupsFailed.set(true),
    });
  }

  private requestPreview() {
    if (hasConditionError(this.conditions()) || this.conditions().length === 0) {
      this.preview.set(null);
      this.previewing.set(false);
      return of(null);
    }

    this.previewing.set(true);
    this.previewError.set(null);

    return this.collections.preview(toConditions(this.conditions()), this.match().value).pipe(
      catchError(() => {
        this.previewError.set('پیش‌نمایش انجام نشد؛ دوباره تلاش کن.');
        this.preview.set(null);
        return of(null);
      }),
      finalize(() => this.previewing.set(false)),
    );
  }
}
