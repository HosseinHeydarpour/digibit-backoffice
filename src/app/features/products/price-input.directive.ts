import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import type { ControlValueAccessor } from '@angular/forms';
import { NG_VALUE_ACCESSOR } from '@angular/forms';

/** Latin digits for a string that may contain Persian or Arabic-Indic digits. */
export function normalizePriceDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[^\d]/g, '');
}

/** Grouped Persian display, or an empty string for "no price". */
export function formatPriceDigits(value: number | null): string {
  if (value === null || value <= 0) {
    return '';
  }

  return new Intl.NumberFormat('fa-IR', {
    useGrouping: true,
    maximumFractionDigits: 0,
  }).format(value);
}

/** The numeric model value of a typed price, or `null` when it is empty. */
export function parsePriceValue(raw: string): number | null {
  const digits = normalizePriceDigits(raw);

  if (digits === '') {
    return null;
  }

  const value = Number(digits);

  return Number.isFinite(value) ? value : null;
}

export interface FormattedPriceInput {
  /** Grouped Persian display, or empty when the field has no positive price. */
  readonly value: string;
  /** Caret index that keeps the same number of digits on its left. */
  readonly caret: number;
}

/**
 * Group a price while the user types without losing the caret.
 *
 * TRACE: `formatPriceInput('1500000', 7)` → `{ value: '۱٬۵۰۰٬۰۰۰', caret: 9 }`.
 * Typing in the middle of `'۱۲۳۴'` with the caret after `'۱۲'` returns caret 3
 * (after `'۲'` in `'۱٬۲۳۴'`), so the next keystroke stays where the user expects.
 */
export function formatPriceInput(raw: string, caret: number): FormattedPriceInput {
  const digitsBefore = normalizePriceDigits(raw.slice(0, caret)).length;
  const value = formatPriceDigits(parsePriceValue(raw));

  if (value === '') {
    return { value, caret: 0 };
  }

  let position = 0;
  let seen = 0;

  while (position < value.length && seen < digitsBefore) {
    if (/[۰-۹]/.test(value.charAt(position))) {
      seen += 1;
    }

    position += 1;
  }

  return { value, caret: digitsBefore === 0 ? 0 : position };
}

/**
 * Price input: grouped Persian digits while typing, with a stable caret.
 *
 * WHY NOT `p-inputnumber`
 * -----------------------
 * PrimeNG 21's InputNumber drops the first `1` typed into an empty field in this
 * RTL/`fa-IR` setup (verified on staging: `123` became `۲۳` and `10` became `1`),
 * and it also loses the value between keystrokes. A price field that cannot
 * accept `1` or `10` is unusable, so this small accessor owns the translation:
 * Persian/Arabic digits in, a number in the form, grouped Persian digits out.
 *
 * Every keystroke is regrouped with `formatPriceInput`, which restores the caret
 * after the same number of digits, so separators appear immediately and editing
 * in the middle does not jump the cursor. The form control always holds a
 * `number | null`, never the display string.
 */
@Directive({
  selector: 'input[appPriceInput]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PriceInputDirective),
      multi: true,
    },
  ],
  host: {
    '(input)': 'onInput($event)',
    '(blur)': 'onBlur()',
  },
})
export class PriceInputDirective implements ControlValueAccessor {
  private readonly input = inject(ElementRef<HTMLInputElement>).nativeElement;

  private onChange: (value: number | null) => void = () => undefined;

  private onTouched: () => void = () => undefined;

  private value: number | null = null;

  writeValue(value: number | null): void {
    this.value = value;

    // The model echoes every keystroke; overwriting a focused field would move
    // the caret to the end and fight the user.
    if (document.activeElement !== this.input) {
      this.input.value = formatPriceDigits(value);
    }
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formatted = formatPriceInput(input.value, input.selectionStart ?? input.value.length);
    this.value = parsePriceValue(input.value);
    this.onChange(this.value);
    input.value = formatted.value;
    input.setSelectionRange(formatted.caret, formatted.caret);
  }

  onBlur(): void {
    this.value = parsePriceValue(this.input.value);
    this.onChange(this.value);
    this.input.value = formatPriceDigits(this.value);
    this.onTouched();
  }
}
