import {
  duplicateSection,
  hiddenSectionCount,
  isCustomSection,
  isLayoutDirty,
  isTempId,
  layoutSignature,
  moveSection,
  newSectionId,
  removeSection,
  sectionTitleMax,
  setFixedCollection,
  setSectionTitle,
  setSectionVisibility,
  toSavePayload,
} from './home-layout';
import type { HomeSection } from './models/home-section.model';

function section(overrides: Partial<HomeSection> = {}): HomeSection {
  return {
    id: '1',
    type: 'slider',
    title: null,
    isVisible: true,
    order: 1,
    config: null,
    ...overrides,
  };
}

const CUSTOM: HomeSection = section({
  id: 'c1',
  type: 'product-carousel',
  title: 'پیشنهادهای ویژه',
  order: 4,
  config: { source: 'category', categoryId: 'cat-1', count: 8 },
});

describe('home-layout (BO-L25)', () => {
  const rows = [
    section({ id: '1', order: 1 }),
    section({ id: '2', order: 2 }),
    section({ id: '3', order: 3 }),
  ];

  it('moves a row without mutating the source array', () => {
    const moved = moveSection(rows, 0, 2);

    expect(moved.map((row) => row.id)).toEqual(['2', '3', '1']);
    expect(rows.map((row) => row.id)).toEqual(['1', '2', '3']);
  });

  it('returns the same array for an invalid or no-op move', () => {
    expect(moveSection(rows, 1, 1)).toBe(rows);
    expect(moveSection(rows, -1, 0)).toBe(rows);
    expect(moveSection(rows, 0, 3)).toBe(rows);
    expect(moveSection(rows, 4, 0)).toBe(rows);
  });

  it('sets only the target row invisible', () => {
    const next = setSectionVisibility(rows, '2', false);

    expect(next[1].isVisible).toBe(false);
    expect(next[0].isVisible).toBe(true);
    expect(next[0]).toBe(rows[0]);
  });

  it('removes a custom carousel, never a fixed section', () => {
    const list = [...rows, CUSTOM];

    expect(removeSection(list, CUSTOM.id)).toHaveLength(3);
    expect(removeSection(list, '1')).toBe(list);
    expect(removeSection(list, 'missing')).toBe(list);
  });

  it('builds the save payload: a fixed row may carry a title, config stays null', () => {
    const titled = section({ id: '1', title: '  تازه‌ترین‌ها  ' });
    const payload = toSavePayload([titled, CUSTOM]);

    expect(payload[0]).toEqual({
      id: '1',
      type: 'slider',
      title: 'تازه‌ترین‌ها',
      isVisible: true,
      config: null,
    });
    expect(payload[1].title).toBe('پیشنهادهای ویژه');
    expect(payload[1].config).toEqual(CUSTOM.config);
  });

  it('sets a fixed title, clears it to null, and clamps it to 80', () => {
    const next = setSectionTitle(rows, '2', '  تیتر تازه  ');

    expect(next[1].title).toBe('تیتر تازه');
    expect(rows[1].title).toBeNull();

    expect(setSectionTitle(rows, '2', '   ')[1].title).toBeNull();
    expect(setSectionTitle(rows, '2', 'ع'.repeat(100))[1].title).toHaveLength(80);
    expect(sectionTitleMax(rows[0])).toBe(80);
  });

  it('refuses to empty a custom title and clamps it to 60', () => {
    const list = [...rows, CUSTOM];

    expect(setSectionTitle(list, CUSTOM.id, '   ')).toBe(list);
    expect(setSectionTitle(list, CUSTOM.id, 'ع'.repeat(100)).at(-1)?.title).toHaveLength(60);
  });

  it('points a fixed product section at a collection, and only those four', () => {
    const newest = section({ id: 'n1', type: 'newest' });
    const slider = section({ id: 's1', type: 'slider' });
    const list = [slider, newest, CUSTOM];

    const next = setFixedCollection(list, 'n1', 'col1');
    expect(next[1].config).toEqual({ collectionId: 'col1' });

    expect(setFixedCollection(list, 's1', 'col1')).toBe(list);
    expect(setFixedCollection(list, CUSTOM.id, 'col1')).toBe(list);

    const cleared = setFixedCollection(next, 'n1', null);
    expect(cleared[1].config).toBeNull();
  });

  it('sends a fixed collection in config and keeps other fixed configs null', () => {
    const newest = section({ id: 'n1', type: 'newest', config: { collectionId: 'col1' } });
    const payload = toSavePayload([rows[0], newest]);

    expect(payload[0].config).toBeNull();
    expect(payload[1].config).toEqual({ collectionId: 'col1' });
  });

  it('sends a locally created row with a null id', () => {
    const temp = { ...CUSTOM, id: newSectionId() };

    expect(isTempId(temp.id)).toBe(true);
    expect(toSavePayload([temp])[0].id).toBeNull();
    expect(isTempId(CUSTOM.id)).toBe(false);
  });

  it('copies a carousel with a fresh id, a copy title and its own config', () => {
    const copy = duplicateSection(CUSTOM, 5);

    expect(copy.id).not.toBe(CUSTOM.id);
    expect(copy.title).toBe('پیشنهادهای ویژه (کپی)');
    expect(copy.order).toBe(5);
    expect(copy.isVisible).toBe(CUSTOM.isVisible);
    expect(copy.config).toEqual(CUSTOM.config);
    expect(copy.config).not.toBe(CUSTOM.config);
  });

  it('keeps a duplicated title inside the 60-character limit', () => {
    const long = {
      ...CUSTOM,
      title: 'ع'.repeat(80),
    };

    const copy = duplicateSection(long, 2);

    expect(copy.title!.length).toBeLessThanOrEqual(60);
    expect(copy.title!.endsWith('(کپی)')).toBe(true);
  });

  it('treats a reorder and a visibility change as dirty, and a copy as clean', () => {
    expect(isLayoutDirty(rows, [...rows])).toBe(false);
    expect(isLayoutDirty(rows, moveSection(rows, 0, 1))).toBe(true);
    expect(isLayoutDirty(rows, setSectionVisibility(rows, '1', false))).toBe(true);
    expect(isLayoutDirty(null, rows)).toBe(false);
  });

  it('changes the signature on reorder even when every field is unchanged', () => {
    expect(layoutSignature(rows)).not.toBe(layoutSignature(moveSection(rows, 0, 1)));
  });

  it('counts hidden sections and recognises the custom type', () => {
    expect(hiddenSectionCount([...rows, section({ id: '4', isVisible: false })])).toBe(1);
    expect(isCustomSection(CUSTOM)).toBe(true);
    expect(isCustomSection(rows[0])).toBe(false);
  });
});
