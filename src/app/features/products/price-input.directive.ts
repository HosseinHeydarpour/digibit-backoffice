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

/**
 * Price input: digits while typing, grouped Persian digits on blur.
 *
 * WHY NOT `p-inputnumber`
 * -----------------------
 * PrimeNG 21's InputNumber drops the first `1` typed into an empty field in this
 * RTL/`fa-IR` setup (verified on staging: `123` became `۲۳` and `10` became `1`),
 * and it also loses the value between keystrokes. A price field that cannot
 * accept `1` or `10` is unusable, so this small accessor owns the translation:
 * Persian/Arabic digits in, a number in the form, grouped Persian digits out.
 *
 * It formats only on blur, which keeps the caret stable while typing. The form
 * control always holds a `number | null`, never the display string.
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
    '(focus)': 'onFocus()',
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
    this.value = parsePriceValue((event.target as HTMLInputElement).value);
    this.onChange(this.value);
  }

  onFocus(): void {
    // The form's initial price is 0, not null; showing that 0 gives the first
    // keystroke a leading zero (`1` → `01`). Treat zero like an empty field.
    this.input.value = this.value !== null && this.value > 0 ? String(this.value) : '';
  }

  onBlur(): void {
    this.value = parsePriceValue(this.input.value);
    this.onChange(this.value);
    this.input.value = formatPriceDigits(this.value);
    this.onTouched();
  }
}
