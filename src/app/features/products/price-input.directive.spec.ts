import {
  formatPriceDigits,
  formatPriceInput,
  normalizePriceDigits,
  parsePriceValue,
} from './price-input.directive';

/**
 * The price accessor replaces PrimeNG InputNumber because that component drops
 * the first `1` typed into an empty RTL price field. These pure helpers are the
 * part that must stay exact.
 */
describe('price input helpers', () => {
  it('turns Persian and Arabic-Indic digits into Latin digits', () => {
    expect(normalizePriceDigits('۱۲۳۴۵۶۷۸۹۰')).toBe('1234567890');
    expect(normalizePriceDigits('١٢٣٤٥٦٧٨٩٠')).toBe('1234567890');
  });

  it('strips grouping separators and spaces before parsing', () => {
    expect(parsePriceValue(' ۲٬۱۰۰٬۰۰۰ تومان ')).toBe(2100000);
    expect(parsePriceValue('1,500,000')).toBe(1500000);
    expect(parsePriceValue('')).toBeNull();
    expect(parsePriceValue('هیچ')).toBeNull();
  });

  it('keeps a leading one', () => {
    expect(parsePriceValue('1')).toBe(1);
    expect(parsePriceValue('10')).toBe(10);
    expect(parsePriceValue('1000')).toBe(1000);
  });

  it('formats editable prices with Persian grouping', () => {
    expect(formatPriceDigits(1)).toBe('۱');
    expect(formatPriceDigits(1000)).toBe('۱٬۰۰۰');
    expect(formatPriceDigits(2_100_000)).toBe('۲٬۱۰۰٬۰۰۰');
    expect(formatPriceDigits(null)).toBe('');
  });

  it('groups while typing and keeps the caret after the same number of digits', () => {
    expect(formatPriceInput('1500000', 7)).toEqual({ value: '۱٬۵۰۰٬۰۰۰', caret: 9 });
    expect(formatPriceInput('1500', 4)).toEqual({ value: '۱٬۵۰۰', caret: 5 });
    expect(formatPriceInput('۱۲۳۴', 2)).toEqual({ value: '۱٬۲۳۴', caret: 3 });
    expect(formatPriceInput('', 0)).toEqual({ value: '', caret: 0 });
    expect(formatPriceInput('abc', 3)).toEqual({ value: '', caret: 0 });
  });
});
