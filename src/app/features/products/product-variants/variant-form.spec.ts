import { FormBuilder } from '@angular/forms';
import type { FormArray, FormGroup } from '@angular/forms';

import {
  MAX_VARIANTS,
  createAttributeGroup,
  createVariantArray,
  createVariantGroup,
  createVariantImageGroup,
  duplicateVariantGroup,
  moveVariantImage,
  nextAvailableSku,
  removeVariantImage,
  setPrimaryVariantImage,
  sumVariantStock,
  toVariantInput,
  variantAttributes,
  variantsPayload,
} from './variant-form';

describe('variant form factories (BO-F10)', () => {
  const fb = new FormBuilder();

  function row(seed: Parameters<typeof createVariantGroup>[1]['seed'] = {}): FormGroup {
    return createVariantGroup(fb, { basePrice: 100, seed });
  }

  it('tc 4/6: a new array is invalid until the first row exists', () => {
    const array = createVariantArray(fb);

    expect(array.length).toBe(0);
    expect(array.hasError('requiredVariants')).toBe(true);

    array.push(row());

    expect(array.hasError('requiredVariants')).toBe(false);
  });

  it('tc 4: a row takes the base price and a zero stock', () => {
    const group = row();

    expect(group.get('sku')?.value).toBe('');
    expect(group.get('price')?.value).toBe(100);
    expect(group.get('stock')?.value).toBe(0);
    expect((group.get('imageUrls') as FormArray).length).toBe(0);
    expect((group.get('attributes') as FormArray).length).toBe(0);
  });

  it('requires at least one image per variant and clears once an image is added', () => {
    const group = row({ sku: 'SKU-1' });
    const images = group.get('imageUrls') as FormArray;

    expect(group.hasError('requiredImage')).toBe(false);
    expect(images.hasError('requiredImage')).toBe(true);

    images.push(createVariantImageGroup(fb));
    expect(images.hasError('requiredImage')).toBe(true);

    images.at(0).get('url')?.setValue('/images/a.webp');
    expect(images.hasError('requiredImage')).toBe(false);

    images.removeAt(0);
    expect(images.hasError('requiredImage')).toBe(true);
  });

  it('tc 7: a seed restores every saved value, including attributes and images', () => {
    const group = row({
      sku: 'SONY-1',
      price: 250,
      stock: 4,
      imageUrls: ['/images/sony.jpg', '/images/sony-back.webp'],
      imageAlts: ['جلو', 'پشت'],
      attributes: { رنگ: 'مشکی', سایز: 'L' },
    });

    expect(group.get('sku')?.value).toBe('SONY-1');
    expect(group.get('price')?.value).toBe(250);
    expect(group.get('stock')?.value).toBe(4);
    expect(toVariantInput(group).imageUrls).toEqual(['/images/sony.jpg', '/images/sony-back.webp']);
    expect(toVariantInput(group).imageAlts).toEqual(['جلو', 'پشت']);
    expect((group.get('attributes') as FormArray).length).toBe(2);
  });

  it('tc 12: an empty attribute pair is a placeholder, not an error', () => {
    const pair = createAttributeGroup(fb);

    expect(pair.valid).toBe(true);

    pair.get('value')?.setValue('مشکی');

    expect(pair.hasError('keyRequired')).toBe(true);
  });

  it('tc 12: a half-filled attribute pair asks for the missing half', () => {
    const withKey = createAttributeGroup(fb, { key: 'رنگ' });
    const withValue = createAttributeGroup(fb, { value: 'مشکی' });

    expect(withKey.hasError('valueRequired')).toBe(true);
    expect(withValue.hasError('keyRequired')).toBe(true);
  });

  it('tc 12: builds the API record from complete, trimmed pairs only', () => {
    const group = row();
    const attributes = group.get('attributes') as FormArray;

    attributes.push(createAttributeGroup(fb, { key: ' رنگ ', value: ' مشکی ' }));
    attributes.push(createAttributeGroup(fb, { key: 'سایز', value: '' }));
    attributes.push(createAttributeGroup(fb, { key: '', value: '' }));

    expect(variantAttributes(group)).toEqual({ رنگ: 'مشکی' });
  });

  it('tc 12: the first value wins when a key is repeated', () => {
    const group = row();
    const attributes = group.get('attributes') as FormArray;

    attributes.push(createAttributeGroup(fb, { key: 'رنگ', value: 'مشکی' }));
    attributes.push(createAttributeGroup(fb, { key: 'رنگ', value: 'سفید' }));

    expect(variantAttributes(group)).toEqual({ رنگ: 'مشکی' });
  });

  it('builds one payload row with numbers and an empty image list', () => {
    const group = row({ sku: ' SKU-1 ', price: 300, stock: 2, attributes: { رنگ: 'مشکی' } });

    expect(toVariantInput(group)).toEqual({
      sku: 'SKU-1',
      attributes: { رنگ: 'مشکی' },
      price: 300,
      discountPrice: null,
      stock: 2,
      imageUrls: [],
      imageAlts: [],
    });
  });

  it('sends every non-empty image URL and its alt, trimmed and in order', () => {
    const group = row({
      sku: 'SKU-1',
      imageUrls: [' /images/a.webp ', '', '/images/b.jpg'],
      imageAlts: [' جلو ', 'حذف‌شده', ' پشت '],
    });
    const images = group.get('imageUrls') as FormArray;

    expect(toVariantInput(group).imageUrls).toEqual(['/images/a.webp', '/images/b.jpg']);
    expect(toVariantInput(group).imageAlts).toEqual(['جلو', 'پشت']);

    images.at(1).get('url')?.setValue('https://cdn.test/c.webp');
    images.at(1).get('alt')?.setValue('کنار');
    expect(toVariantInput(group).imageUrls).toEqual([
      '/images/a.webp',
      'https://cdn.test/c.webp',
      '/images/b.jpg',
    ]);
    expect(toVariantInput(group).imageAlts).toEqual(['جلو', 'کنار', 'پشت']);
  });

  it('reorders images with their alt and moves the chosen one to primary', () => {
    const group = row({
      sku: 'SKU-1',
      imageUrls: ['/a.jpg', '/b.jpg', '/c.jpg'],
      imageAlts: ['A', 'B', 'C'],
    });
    const images = group.get('imageUrls') as FormArray;

    expect(moveVariantImage(images, 2, 1)).toBe(true);
    expect(toVariantInput(group).imageUrls).toEqual(['/a.jpg', '/c.jpg', '/b.jpg']);
    expect(toVariantInput(group).imageAlts).toEqual(['A', 'C', 'B']);

    expect(setPrimaryVariantImage(images, 2)).toBe(true);
    expect(toVariantInput(group).imageUrls).toEqual(['/b.jpg', '/a.jpg', '/c.jpg']);
    expect(toVariantInput(group).imageAlts).toEqual(['B', 'A', 'C']);
    expect(removeVariantImage(images, 0)).toBe(true);
    expect(toVariantInput(group).imageUrls).toEqual(['/a.jpg', '/c.jpg']);
  });

  it('keeps a saved discount price in the payload (UI-002)', () => {
    const group = row({ sku: 'SKU-1', price: 300, discountPrice: 240, stock: 2 });

    expect(group.get('discountPrice')?.value).toBe(240);
    expect(toVariantInput(group).discountPrice).toBe(240);

    group.get('discountPrice')?.setValue('');
    expect(toVariantInput(group).discountPrice).toBeNull();
  });

  it('refuses a discount above the selling price', () => {
    const group = row({ sku: 'SKU-1', price: 100, discountPrice: 120 });

    expect(group.hasError('discountAbovePrice')).toBe(true);

    group.get('discountPrice')?.setValue(90);
    expect(group.hasError('discountAbovePrice')).toBe(false);
  });

  it('maps every row into the payload in form order', () => {
    const array = createVariantArray(fb);
    array.push(row({ sku: 'A', price: 10 }));
    array.push(row({ sku: 'B', price: 20 }));

    expect(variantsPayload(array).map((variant) => variant.sku)).toEqual(['A', 'B']);
  });

  it('tc 5: sums only finite, positive stock values', () => {
    const array = createVariantArray(fb);
    array.push(row({ stock: 2 }));
    array.push(row({ stock: 5 }));
    array.push(row({ stock: -1 }));
    array.at(2).get('stock')?.setValue('abc');

    expect(sumVariantStock(array)).toBe(7);
  });

  it('finds the first free duplicate SKU', () => {
    expect(nextAvailableSku('', ['A'])).toBe('');
    expect(nextAvailableSku('A', [])).toBe('A');
    expect(nextAvailableSku('A', ['A'])).toBe('A-2');
    expect(nextAvailableSku('A', ['A', 'A-2'])).toBe('A-3');
    expect(nextAvailableSku('A', ['a', 'A-2'])).toBe('A-3');
  });

  it('tc 3: a duplicate gets a free SKU but keeps the sellable values and images', () => {
    const source = row({
      sku: 'SONY-1',
      price: 250,
      stock: 4,
      imageUrls: ['/images/sony.jpg', '/images/sony-back.jpg'],
      imageAlts: ['جلو', 'پشت'],
      attributes: { رنگ: 'مشکی' },
    });

    const copy = duplicateVariantGroup(fb, source, ['SONY-1']);

    expect(copy.get('sku')?.value).toBe('SONY-1-2');
    expect(copy.get('price')?.value).toBe(250);
    expect(copy.get('stock')?.value).toBe(4);
    expect(toVariantInput(copy).imageUrls).toEqual(['/images/sony.jpg', '/images/sony-back.jpg']);
    expect(toVariantInput(copy).imageAlts).toEqual(['جلو', 'پشت']);
    expect(variantAttributes(copy)).toEqual({ رنگ: 'مشکی' });
  });

  it('quotes the ceiling from one constant', () => {
    expect(MAX_VARIANTS).toBe(50);
  });
});
