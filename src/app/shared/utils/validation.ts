// src/app/shared/utils/validation.ts
//
// Shared format checks for values the panel will accept (BO-P02). They take
// the raw string so callers can validate before trimming or submitting, and
// accept Persian/Arabic digits for the numeric formats.

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹٠-٩]/g, (digit) => {
      const persian = PERSIAN_DIGITS.indexOf(digit);
      return String(persian === -1 ? ARABIC_DIGITS.indexOf(digit) : persian);
    })
    .trim();
}

/** An Iranian mobile number: `09` followed by nine digits. */
export function isValidMobile(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^09\d{9}$/.test(toLatinDigits(value));
}

/** An email with a local part, `@` and a dotted domain, and no whitespace. */
export function isValidEmail(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * An Iranian national code: ten digits with the official checksum and the
 * all-same-digit rejection (`1111111111` passes the arithmetic but is not a
 * real code).
 */
export function isValidNationalCode(value: string | null | undefined): boolean {
  if (typeof value !== 'string') {
    return false;
  }

  const code = toLatinDigits(value);
  if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) {
    return false;
  }

  let sum = 0;
  for (let index = 0; index < 9; index++) {
    sum += Number(code[index]) * (10 - index);
  }

  const checkDigit = Number(code[9]);
  const remainder = sum % 11;
  return remainder < 2 ? checkDigit === remainder : checkDigit === 11 - remainder;
}
