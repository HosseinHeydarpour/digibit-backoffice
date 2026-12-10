// src/app/features/collections/collection-conditions.ts
//
// The pure half of the automatic condition builder (BO-CL-07): the field table,
// the operator table, the form factories and the validation sentences. Keeping
// them out of the component means the rules are testable without a TestBed and
// the template only renders what this file decided.

import { FormArray, FormControl, FormGroup } from '@angular/forms';
import type { EntityId, SelectOption } from '@shared/models';

import type {
  CollectionCondition,
  CollectionConditionField,
  CollectionConditionOperator,
  CollectionMatch,
} from './models/collection.model';

export type ConditionValueKind = 'select' | 'number' | 'text' | 'status' | 'date';

export interface ConditionFieldMeta {
  readonly label: string;
  readonly kind: ConditionValueKind;
  readonly operators: readonly CollectionConditionOperator[];
}

/** The closed set from BE-CL-03, with the controls each field needs. */
export const CONDITION_FIELDS: Readonly<Record<CollectionConditionField, ConditionFieldMeta>> = {
  brand: { label: 'برند', kind: 'select', operators: ['is', 'isNot'] },
  category: { label: 'دسته‌بندی', kind: 'select', operators: ['is', 'isNot'] },
  price: {
    label: 'قیمت',
    kind: 'number',
    operators: ['greaterThan', 'lessThan', 'between', 'is', 'isNot'],
  },
  stock: {
    label: 'موجودی',
    kind: 'number',
    operators: ['greaterThan', 'lessThan', 'between', 'is', 'isNot'],
  },
  status: { label: 'وضعیت', kind: 'status', operators: ['is', 'isNot'] },
  name: { label: 'نام محصول', kind: 'text', operators: ['contains', 'is', 'isNot'] },
  createdAt: {
    label: 'تاریخ ایجاد',
    kind: 'date',
    operators: ['between', 'greaterThan', 'lessThan'],
  },
};

export const OPERATOR_LABELS: Readonly<Record<CollectionConditionOperator, string>> = {
  is: 'هست',
  isNot: 'نیست',
  contains: 'شامل',
  greaterThan: 'بیشتر از',
  lessThan: 'کمتر از',
  between: 'بین',
};

export const STATUS_OPTIONS: readonly SelectOption<string>[] = [
  { label: 'منتشرشده', value: 'published' },
  { label: 'پیش‌نویس', value: 'draft' },
  { label: 'غیرفعال', value: 'inactive' },
];

/** The field/operator rows in the order a Persian reader scans them. */
export const FIELD_OPTIONS: readonly SelectOption<CollectionConditionField>[] = (
  Object.keys(CONDITION_FIELDS) as CollectionConditionField[]
).map((field) => ({ label: CONDITION_FIELDS[field].label, value: field }));

export type ConditionForm = FormGroup<{
  field: FormControl<CollectionConditionField>;
  operator: FormControl<CollectionConditionOperator>;
  value: FormControl<string | null>;
  value2: FormControl<string | null>;
}>;

export function createConditionGroup(condition?: CollectionCondition): ConditionForm {
  const field = condition?.field ?? 'brand';
  const operator = condition?.operator ?? CONDITION_FIELDS[field].operators[0];

  return new FormGroup({
    field: new FormControl<CollectionConditionField>(field, { nonNullable: true }),
    operator: new FormControl<CollectionConditionOperator>(operator, { nonNullable: true }),
    value: new FormControl<string | null>(
      condition?.value === null || condition?.value === undefined ? null : String(condition.value),
    ),
    value2: new FormControl<string | null>(
      condition?.value2 === null || condition?.value2 === undefined
        ? null
        : String(condition.value2),
    ),
  });
}

export function createConditionsArray(
  conditions: readonly CollectionCondition[] = [],
): FormArray<ConditionForm> {
  return new FormArray<ConditionForm>(
    conditions.map((condition) => createConditionGroup(condition)),
  );
}

/** Switching the field resets the operator to a legal one and clears the values. */
export function resetConditionForField(group: ConditionForm): void {
  const meta = CONDITION_FIELDS[group.controls.field.value];
  group.controls.operator.setValue(meta.operators[0]);
  group.controls.value.setValue(null);
  group.controls.value2.setValue(null);
}

/** Switching to/from `between` decides whether the second value exists. */
export function resetConditionForOperator(group: ConditionForm): void {
  if (group.controls.operator.value !== 'between') {
    group.controls.value2.setValue(null);
  }
}

/** One sentence for the first problem, or `null` when the row can be sent. */
export function conditionError(group: ConditionForm): string | null {
  const field = group.controls.field.value;
  const operator = group.controls.operator.value;
  const meta = CONDITION_FIELDS[field];
  const value = group.controls.value.value?.trim() ?? '';
  const value2 = group.controls.value2.value?.trim() ?? '';

  if (value === '') {
    return `${meta.label}: مقدار را وارد کن.`;
  }

  if (meta.kind === 'number') {
    const start = Number(value);

    if (!Number.isFinite(start) || start < 0) {
      return `${meta.label}: یک عدد نامنفی وارد کن.`;
    }

    if (operator === 'between') {
      const end = Number(value2);

      if (value2 === '' || !Number.isFinite(end) || end < start) {
        return `${meta.label}: پایان بازه باید بزرگ‌تر یا مساوی شروع باشد.`;
      }
    }
  }

  if (meta.kind === 'date' && operator === 'between') {
    if (value2 === '') {
      return 'تاریخ ایجاد: تاریخ پایان را انتخاب کن.';
    }

    if (value > value2) {
      return 'تاریخ ایجاد: پایان بازه باید بعد از شروع باشد.';
    }
  }

  return null;
}

export function hasConditionError(array: FormArray<ConditionForm>): boolean {
  return array.controls.some((group) => conditionError(group) !== null);
}

/**
 * One row of the wire body. A numeric field travels as a number; everything
 * else (an id, a status, an ISO date) travels as the string the control holds.
 * `value2` is sent only for `between`.
 */
export function toCondition(group: ConditionForm): CollectionCondition {
  const field = group.controls.field.value;
  const meta = CONDITION_FIELDS[field];
  const raw = group.controls.value.value?.trim() ?? '';
  const value: string | number = meta.kind === 'number' ? Number(raw) : raw;

  if (group.controls.operator.value !== 'between') {
    return { field, operator: group.controls.operator.value, value };
  }

  const raw2 = group.controls.value2.value?.trim() ?? '';

  return {
    field,
    operator: 'between',
    value,
    value2: meta.kind === 'number' ? Number(raw2) : raw2,
  };
}

/** The whole array, valid rows only; the caller checks validity first. */
export function toConditions(array: FormArray<ConditionForm>): CollectionCondition[] {
  return array.controls.map((group) => toCondition(group));
}

export function isBetween(group: ConditionForm): boolean {
  return group.controls.operator.value === 'between';
}

/** A field's options, when the value is picked from a list. */
export interface ConditionLookups {
  readonly brands: readonly SelectOption<EntityId>[];
  readonly categories: readonly SelectOption<EntityId>[];
}

/** The label/operator text a saved condition shows in the list and docs. */
export function describeMatch(match: CollectionMatch): string {
  return match === 'all' ? 'همهٔ شرط‌ها' : 'هر یک از شرط‌ها';
}
