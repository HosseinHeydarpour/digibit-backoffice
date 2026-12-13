import { categoryHealth } from './category-health';

describe('categoryHealth (U-09)', () => {
  it('flags both gaps when the description and the SEO title are empty', () => {
    expect(categoryHealth({ description: '', seoTitle: '' })).toEqual([
      { id: 'description', label: 'بدون متن', icon: 'pi pi-align-right' },
      { id: 'seo', label: 'سئو ناقص', icon: 'pi pi-search' },
    ]);
  });

  it('stays quiet on a filled row, including whitespace-only text', () => {
    expect(
      categoryHealth({ description: 'لوازم برقی', seoTitle: 'لوازم برقی | دیجی‌بیت' }),
    ).toEqual([]);
    expect(categoryHealth({ description: '   ', seoTitle: '  ' })).toHaveLength(2);
  });

  it('treats a missing seoTitle as unknown, never as empty', () => {
    // An API that predates U-08 omits the field; accusing the row would be a lie.
    expect(categoryHealth({ description: 'لوازم برقی', seoTitle: undefined })).toEqual([]);
  });
});
