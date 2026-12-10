import { FormControl } from '@angular/forms';

import {
  CONDITION_FIELDS,
  conditionError,
  createConditionGroup,
  createConditionsArray,
  hasConditionError,
  isBetween,
  resetConditionForField,
  resetConditionForOperator,
  toCondition,
} from './collection-conditions';

describe('collection conditions (BO-CL-07)', () => {
  it('offers only the operators the field supports', () => {
    expect(CONDITION_FIELDS.brand.operators).toEqual(['is', 'isNot']);
    expect(CONDITION_FIELDS.price.operators).toContain('between');
    expect(CONDITION_FIELDS.createdAt.operators).toContain('between');
    expect(CONDITION_FIELDS.name.operators).toContain('contains');
  });

  it('builds a valid row from a saved condition', () => {
    const group = createConditionGroup({
      field: 'price',
      operator: 'between',
      value: 10,
      value2: 20,
    });

    expect(group.controls.field.value).toBe('price');
    expect(group.controls.operator.value).toBe('between');
    expect(group.controls.value.value).toBe('10');
    expect(group.controls.value2.value).toBe('20');
    expect(conditionError(group)).toBeNull();
  });

  it('requires a value and a second end for between', () => {
    const group = createConditionGroup({ field: 'price', operator: 'greaterThan', value: 10 });

    expect(conditionError(group)).toBeNull();

    group.controls.value.setValue(null);
    expect(conditionError(group)).toContain('مقدار را وارد کن');

    group.controls.value.setValue('10');
    group.controls.operator.setValue('between');
    expect(conditionError(group)).toContain('پایان بازه');

    group.controls.value2.setValue('20');
    expect(conditionError(group)).toBeNull();
  });

  it('rejects a negative number and a reversed range', () => {
    const price = createConditionGroup({ field: 'price', operator: 'greaterThan', value: 10 });

    price.controls.value.setValue('-1');
    expect(conditionError(price)).toContain('عدد نامنفی');

    price.controls.operator.setValue('between');
    price.controls.value.setValue('20');
    price.controls.value2.setValue('10');
    expect(conditionError(price)).toContain('پایان بازه');
  });

  it('checks a date range in the same order', () => {
    const group = createConditionGroup({
      field: 'createdAt',
      operator: 'between',
      value: '2026-05-01',
      value2: '2026-05-31',
    });

    expect(conditionError(group)).toBeNull();

    group.controls.value2.setValue('2026-04-01');
    expect(conditionError(group)).toContain('پایان بازه باید بعد از شروع باشد');
  });

  it('converts a numeric field to a number and keeps others as strings', () => {
    const price = createConditionGroup({ field: 'stock', operator: 'is', value: 4 });
    const name = createConditionGroup({ field: 'name', operator: 'contains', value: 'سونی' });

    expect(toCondition(price)).toEqual({ field: 'stock', operator: 'is', value: 4 });
    expect(toCondition(name)).toEqual({ field: 'name', operator: 'contains', value: 'سونی' });
  });

  it('drops value2 unless the operator is between', () => {
    const group = createConditionGroup({ field: 'name', operator: 'contains', value: 'سونی' });
    group.controls.value2.setValue('دورریختنی');

    expect(toCondition(group)).not.toHaveProperty('value2');
  });

  it('resets the operator and both values when the field changes', () => {
    const group = createConditionGroup({
      field: 'price',
      operator: 'between',
      value: 1,
      value2: 2,
    });

    group.controls.field.setValue('status');
    resetConditionForField(group);

    expect(group.controls.operator.value).toBe('is');
    expect(group.controls.value.value).toBeNull();
    expect(group.controls.value2.value).toBeNull();
  });

  it('drops the second value when the operator leaves between', () => {
    const group = createConditionGroup({
      field: 'price',
      operator: 'between',
      value: 1,
      value2: 2,
    });

    group.controls.operator.setValue('greaterThan');
    resetConditionForOperator(group);

    expect(group.controls.value2.value).toBeNull();
    expect(isBetween(group)).toBe(false);
  });

  it('tells the caller when any row is incomplete', () => {
    const array = createConditionsArray([
      { field: 'brand', operator: 'is', value: 'b1' },
      { field: 'price', operator: 'greaterThan', value: null },
    ]);

    expect(array.length).toBe(2);
    expect(hasConditionError(array)).toBe(true);

    array.at(1).controls.value.setValue('10');
    expect(hasConditionError(array)).toBe(false);
  });

  it('keeps the value control usable by the Jalali datepicker', () => {
    const group = createConditionGroup({
      field: 'createdAt',
      operator: 'greaterThan',
      value: '2026-01-01',
    });
    const control = group.controls.value as FormControl<string | null>;

    control.setValue('2026-02-01');
    expect(toCondition(group).value).toBe('2026-02-01');
  });
});
