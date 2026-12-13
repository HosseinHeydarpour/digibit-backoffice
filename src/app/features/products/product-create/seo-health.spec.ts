import { buildSeoHealth } from './seo-health';
import type { SeoHealthInput } from './seo-health';

/** A product that answers all four rows; each test breaks one of them. */
const COMPLETE: SeoHealthInput = {
  brandId: '5',
  description: 'د'.repeat(80),
  seoTitle: 'هدفون سونی WH-1000XM5 | دیجی‌بیت',
  seoDescription: 'حذف نویز فعال و ۳۰ ساعت باتری.',
  images: [{ alt: 'هدفون سونی' }],
};

function rows(changes: Partial<SeoHealthInput>) {
  return buildSeoHealth({ ...COMPLETE, ...changes });
}

function row(changes: Partial<SeoHealthInput>, id: string) {
  return rows(changes).find((item) => item.id === id);
}

describe('buildSeoHealth (U-09)', () => {
  it('answers four rows in a fixed order and calls a complete product ready', () => {
    const result = buildSeoHealth(COMPLETE);

    expect(result.map((item) => item.id)).toEqual(['brand', 'description', 'imageAlt', 'meta']);
    expect(result.every((item) => item.ok)).toBe(true);
  });

  it('tc 1: the brand row needs a brand id, not just the empty sentinel', () => {
    expect(row({}, 'brand')?.ok).toBe(true);

    const missing = row({ brandId: '' }, 'brand');
    expect(missing?.ok).toBe(false);
    expect(missing?.detail).toContain('انتخاب نشده');
  });

  it('tc 2: the description must reach 80 after trimming and dropping tags', () => {
    expect(row({ description: 'د'.repeat(79) }, 'description')?.ok).toBe(false);
    expect(row({ description: 'د'.repeat(79) }, 'description')?.detail).toContain('۷۹ از ۸۰');
    expect(row({ description: 'د'.repeat(80) }, 'description')?.ok).toBe(true);

    // Surrounding space is not text, and neither is markup the server strips.
    expect(row({ description: `  ${'د'.repeat(80)}  ` }, 'description')?.ok).toBe(true);
    expect(row({ description: `<p>${'د'.repeat(80)}</p>` }, 'description')?.ok).toBe(true);
    expect(row({ description: `<p>${'د'.repeat(40)}</p>` }, 'description')?.ok).toBe(false);
  });

  it('tc 3: at least one image must carry a non-empty alt', () => {
    expect(row({ images: [] }, 'imageAlt')?.ok).toBe(false);
    expect(row({ images: [{ alt: '  ' }] }, 'imageAlt')?.ok).toBe(false);

    const one = row({ images: [{ alt: '  ' }, { alt: 'هدفون سونی' }] }, 'imageAlt');
    expect(one?.ok).toBe(true);
    expect(one?.detail).toContain('۱');
  });

  it('tc 4: both meta fields must be written', () => {
    expect(row({ seoTitle: '' }, 'meta')?.ok).toBe(false);
    expect(row({ seoDescription: '   ' }, 'meta')?.ok).toBe(false);
    expect(row({ seoTitle: '', seoDescription: '' }, 'meta')?.detail).toContain('خالی');
  });
});
