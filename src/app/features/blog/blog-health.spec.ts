import { blogSeoIncomplete } from './blog-health';

describe('blogSeoIncomplete (U-09)', () => {
  it('flags an article missing either SEO field, including whitespace only', () => {
    expect(blogSeoIncomplete({ seoTitle: '', seoDescription: 'توضیح' })).toBe(true);
    expect(blogSeoIncomplete({ seoTitle: 'عنوان', seoDescription: '' })).toBe(true);
    expect(blogSeoIncomplete({ seoTitle: '   ', seoDescription: 'توضیح' })).toBe(true);
    expect(blogSeoIncomplete({ seoTitle: '', seoDescription: '' })).toBe(true);
  });

  it('leaves a complete article alone', () => {
    expect(blogSeoIncomplete({ seoTitle: 'عنوان سئو', seoDescription: 'توضیح سئو' })).toBe(false);
  });
});
