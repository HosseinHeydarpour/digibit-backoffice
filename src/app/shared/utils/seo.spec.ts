import { FormControl } from '@angular/forms';

import {
  SEO_DESCRIPTION_LONG,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_LONG,
  SEO_TITLE_MAX,
  seoLength,
  seoLengthTone,
  seoLengthValidator,
} from './seo';

describe('SEO length meter (U-08)', () => {
  it('counts what the API counts: trimmed, code points', () => {
    expect(seoLength('  کیف  ')).toBe(3);
    expect(seoLength(null)).toBe(0);
    expect(seoLength(undefined)).toBe(0);
    expect(seoLength('😀')).toBe(1);
  });

  it('marks the title at 60, 61, 70 and 71', () => {
    expect(seoLengthTone(60, SEO_TITLE_LONG, SEO_TITLE_MAX)).toBe('ok');
    expect(seoLengthTone(61, SEO_TITLE_LONG, SEO_TITLE_MAX)).toBe('long');
    expect(seoLengthTone(70, SEO_TITLE_LONG, SEO_TITLE_MAX)).toBe('long');
    expect(seoLengthTone(71, SEO_TITLE_LONG, SEO_TITLE_MAX)).toBe('over');
  });

  it('marks the description at 155, 156, 160 and 161', () => {
    expect(seoLengthTone(155, SEO_DESCRIPTION_LONG, SEO_DESCRIPTION_MAX)).toBe('ok');
    expect(seoLengthTone(156, SEO_DESCRIPTION_LONG, SEO_DESCRIPTION_MAX)).toBe('long');
    expect(seoLengthTone(160, SEO_DESCRIPTION_LONG, SEO_DESCRIPTION_MAX)).toBe('long');
    expect(seoLengthTone(161, SEO_DESCRIPTION_LONG, SEO_DESCRIPTION_MAX)).toBe('over');
  });

  it('accepts empty text and rejects one code point past the cap', () => {
    const validator = seoLengthValidator(SEO_TITLE_MAX);

    expect(validator(new FormControl(''))).toBeNull();
    expect(validator(new FormControl('   '))).toBeNull();
    expect(validator(new FormControl('x'.repeat(SEO_TITLE_MAX)))).toBeNull();
    expect(validator(new FormControl(`${'x'.repeat(SEO_TITLE_MAX)} `))).toBeNull();
    expect(validator(new FormControl('x'.repeat(SEO_TITLE_MAX + 1)))).toEqual({
      maxlength: { requiredLength: SEO_TITLE_MAX, actualLength: SEO_TITLE_MAX + 1 },
    });
  });
});
