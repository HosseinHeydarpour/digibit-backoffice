import type { CategoryLookupRow } from './models/section-lookup.model';
import { buildBrandOptions, buildCategoryOptions } from './section-lookup';

describe('section-lookup (BO-L36)', () => {
  const CATEGORIES: readonly CategoryLookupRow[] = [
    { id: '1', name: 'لوازم برقی' },
    { id: '2', name: 'صوتی', parentId: '1' },
    { id: '3', name: 'هدفون', parentId: '2' },
    { id: '4', name: 'بازنشسته', parentId: '1', isActive: false },
    { id: '5', name: 'بدون دسته‌بندی', isDefault: true },
    { id: '6', name: 'یتیم', parentId: 'missing' },
  ];

  it('gives a category its full path and keeps the list sorted', () => {
    const options = buildCategoryOptions(CATEGORIES);
    const labels = options.map((option) => option.label);

    expect(labels).toContain('لوازم برقی / صوتی / هدفون');
    expect(labels).toContain('لوازم برقی / صوتی');
    expect(labels).toContain('لوازم برقی');
    expect(labels).toContain('یتیم');
    expect(options.find((option) => option.value === '3')?.label).toBe('لوازم برقی / صوتی / هدفون');
    expect([...labels].sort((a, b) => a.localeCompare(b, 'fa'))).toEqual(labels);
  });

  it('drops inactive rows and the default bucket', () => {
    const labels = buildCategoryOptions(CATEGORIES).map((option) => option.label);

    expect(labels.some((label) => label.includes('بازنشسته'))).toBe(false);
    expect(labels.some((label) => label.includes('بدون دسته‌بندی'))).toBe(false);
  });

  it('keeps a category whose parent is missing', () => {
    const options = buildCategoryOptions([{ id: '9', name: 'یتیم', parentId: 'gone' }]);

    expect(options).toEqual([{ label: 'یتیم', value: '9' }]);
  });

  it('stops a corrupt parent cycle instead of looping', () => {
    const options = buildCategoryOptions([
      { id: 'a', name: 'الف', parentId: 'b' },
      { id: 'b', name: 'ب', parentId: 'a' },
    ]);

    expect(options).toHaveLength(2);
    expect(options.every((option) => option.label.length < 80)).toBe(true);
  });

  it('keeps active brands and sorts them by name', () => {
    const options = buildBrandOptions([
      { id: '1', name: 'سونی' },
      { id: '2', name: 'اپل' },
      { id: '3', name: 'قدیمی', isActive: false },
    ]);

    expect(options).toEqual([
      { label: 'اپل', value: '2' },
      { label: 'سونی', value: '1' },
    ]);
  });
});
