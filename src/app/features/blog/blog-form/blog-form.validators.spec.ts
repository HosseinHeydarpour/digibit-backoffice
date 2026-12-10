import { FormControl } from '@angular/forms';

import {
  BLOG_TITLE_MAX,
  BLOG_TITLE_MIN,
  blogSlugValidator,
  blogSummaryValidator,
  blogTextLength,
  blogTitleValidator,
  publishBlocker,
} from './blog-form.validators';

describe('blog form validators (BO-L10)', () => {
  it('trims the title before counting', () => {
    const control = new FormControl('   ab   ', { nonNullable: true });
    control.setValidators(blogTitleValidator);
    control.updateValueAndValidity();

    expect(control.errors?.['minlength']).toBeTruthy();
  });

  it('accepts a title on both limits', () => {
    for (const title of ['a'.repeat(BLOG_TITLE_MIN), 'a'.repeat(BLOG_TITLE_MAX)]) {
      expect(blogTitleValidator(new FormControl(title))).toBeNull();
    }

    expect(
      blogTitleValidator(new FormControl('a'.repeat(BLOG_TITLE_MAX + 1)))?.['maxlength'],
    ).toBeTruthy();
  });

  it('only allows an ascii slug', () => {
    expect(blogSlugValidator(new FormControl('laptop-buying-guide'))).toBeNull();
    expect(blogSlugValidator(new FormControl('راهنمای-خرید'))?.['pattern']).toBe(true);
    expect(blogSlugValidator(new FormControl(''))?.['required']).toBe(true);
  });

  it('caps the summary', () => {
    expect(blogSummaryValidator(new FormControl('a'.repeat(320)))).toBeNull();
    expect(blogSummaryValidator(new FormControl('a'.repeat(321)))?.['maxlength']).toBeTruthy();
  });

  it('measures the content as text, not markup', () => {
    expect(blogTextLength('<p>hello <b>world</b></p>')).toBe(11);
    expect(blogTextLength('<p></p>')).toBe(0);
  });

  it('blocks publishing without a body, category or cover', () => {
    const base = {
      title: 'راهنمای خرید لپ‌تاپ',
      contentHtml: '<p>متن کافی برای انتشار یک مقالهٔ کامل.</p>',
      categoryId: 'c1',
      coverMediaAssetId: 'm1',
    };

    expect(publishBlocker(base)).toBeNull();
    expect(publishBlocker({ ...base, contentHtml: '<p>کم</p>' })).toContain('کوتاه');
    expect(publishBlocker({ ...base, categoryId: '' })).toContain('دسته');
    expect(publishBlocker({ ...base, coverMediaAssetId: null })).toContain('کاور');
  });
});
