import { isValidEmail, isValidMobile, isValidNationalCode } from './validation';

describe('shared format validation (BO-P02)', () => {
  describe('isValidMobile', () => {
    it.each(['09121234567', '09351234567', ' 09121234567 ', '۰۹۱۲۱۲۳۴۵۶۷'])(
      'accepts %s',
      (value) => {
        expect(isValidMobile(value)).toBe(true);
      },
    );

    it.each(['', '9121234567', '0912123456', '091212345678', '0912abc4567', null, undefined])(
      'rejects %s',
      (value) => {
        expect(isValidMobile(value)).toBe(false);
      },
    );
  });

  describe('isValidEmail', () => {
    it.each(['owner@example.com', 'maryam.hosseini@example.co.uk', '  a@b.co  '])(
      'accepts %s',
      (value) => {
        expect(isValidEmail(value)).toBe(true);
      },
    );

    it.each(['', 'plain', 'a@b', 'a@b.', '@example.com', 'a b@example.com', 'a@@b.com', null])(
      'rejects %s',
      (value) => {
        expect(isValidEmail(value)).toBe(false);
      },
    );
  });

  describe('isValidNationalCode', () => {
    it('accepts codes whose checksum matches (remainder under 2 and 2 or more)', () => {
      expect(isValidNationalCode('1234567891')).toBe(true);
      expect(isValidNationalCode('0012345679')).toBe(true);
      expect(isValidNationalCode('0499370899')).toBe(true);
      expect(isValidNationalCode('۰۴۹۹۳۷۰۸۹۹')).toBe(true);
    });

    it('rejects a wrong checksum, all-same digits and malformed input', () => {
      expect(isValidNationalCode('0012345678')).toBe(false);
      expect(isValidNationalCode('1111111111')).toBe(false);
      expect(isValidNationalCode('049937089')).toBe(false);
      expect(isValidNationalCode('04993708990')).toBe(false);
      expect(isValidNationalCode('04993708aa')).toBe(false);
      expect(isValidNationalCode('')).toBe(false);
      expect(isValidNationalCode(null)).toBe(false);
      expect(isValidNationalCode(undefined)).toBe(false);
    });
  });
});
