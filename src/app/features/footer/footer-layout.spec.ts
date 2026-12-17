import {
  FOOTER_LINKS_MAX,
  addLink,
  cloneFooter,
  footerErrors,
  footerSignature,
  isFooterDirty,
  linkHrefKey,
  linkLabelKey,
  removeLink,
  setColumnTitle,
  setLinkHref,
  setLinkLabel,
  titleKey,
  toFooterPayload,
} from './footer-layout';
import type { FooterLayout } from './models/footer.model';

function layout(): FooterLayout {
  return {
    columns: [
      { title: 'راهنما', links: [{ label: 'سوالات', href: '/faq' }] },
      { title: 'قوانین', links: [{ label: 'حریم خصوصی', href: '/page/privacy' }] },
      { title: 'درباره', links: [{ label: 'تماس', href: '/contact' }] },
      { title: 'حساب', links: [{ label: 'سبد خرید', href: '/cart' }] },
    ],
  };
}

describe('footer-layout', () => {
  it('clones columns and links without sharing arrays', () => {
    const source = layout();
    const copy = cloneFooter(source);
    const changed = setLinkHref(copy, 0, 0, '/blog');

    expect(changed.columns[0].links[0].href).toBe('/blog');
    expect(source.columns[0].links[0].href).toBe('/faq');
    expect(copy).not.toBe(source);
    expect(copy.columns[0].links).not.toBe(source.columns[0].links);
  });

  it('edits one title or link immutably and keeps other columns intact', () => {
    const source = layout();
    const renamed = setColumnTitle(source, 1, 'قوانین سایت');
    const relabeled = setLinkLabel(renamed, 0, 0, 'پرسش‌های متداول');
    const relinked = setLinkHref(relabeled, 0, 0, '/blog');

    expect(relinked.columns[1].title).toBe('قوانین سایت');
    expect(relinked.columns[0].links[0]).toEqual({
      label: 'پرسش‌های متداول',
      href: '/blog',
    });
    expect(source.columns[1].title).toBe('قوانین');
    expect(relinked.columns[2]).toBe(source.columns[2]);
  });

  it('adds and removes links, capped at the server limit', () => {
    let current = layout();

    for (let index = 0; index < FOOTER_LINKS_MAX + 2; index++) {
      current = addLink(current, 0);
    }

    expect(current.columns[0].links).toHaveLength(FOOTER_LINKS_MAX);

    const removed = removeLink(current, 0, 0);
    expect(removed.columns[0].links).toHaveLength(FOOTER_LINKS_MAX - 1);
    expect(current.columns[0].links).toHaveLength(FOOTER_LINKS_MAX);
  });

  it('reports field-keyed errors for empty and invalid values', () => {
    const invalid: FooterLayout = {
      columns: [
        { title: ' ', links: [{ label: '', href: '' }] },
        { title: 'x'.repeat(81), links: [{ label: 'لینک', href: 'https://example.com' }] },
        { title: 'درباره', links: [{ label: 'ی'.repeat(81), href: '/about' }] },
        { title: 'حساب', links: [] },
      ],
    };
    const errors = footerErrors(invalid);

    expect(errors[titleKey(0)]).toBeTruthy();
    expect(errors[linkLabelKey(0, 0)]).toBeTruthy();
    expect(errors[linkHrefKey(0, 0)]).toBeTruthy();
    expect(errors[titleKey(1)]).toBeTruthy();
    expect(errors[linkHrefKey(1, 0)]).toBeTruthy();
    expect(errors[linkLabelKey(2, 0)]).toBeTruthy();
    expect(footerErrors(layout())).toEqual({});
  });

  it('rejects a footer that does not have four columns', () => {
    const errors = footerErrors({ columns: layout().columns.slice(0, 3) });

    expect(errors['columns']).toContain('4');
  });

  it('compares trimmed signatures for dirty state', () => {
    const saved = layout();
    const spaced = setColumnTitle(saved, 0, ' راهنما ');
    const edited = setColumnTitle(saved, 0, 'راهنمای خرید');

    expect(footerSignature(spaced)).toBe(footerSignature(saved));
    expect(isFooterDirty(saved, spaced)).toBe(false);
    expect(isFooterDirty(saved, edited)).toBe(true);
    expect(isFooterDirty(null, saved)).toBe(false);
  });

  it('sends trimmed values in the payload', () => {
    const payload = toFooterPayload({
      columns: layout().columns.map((column, index) =>
        index === 0
          ? { title: ' راهنما ', links: [{ label: ' سوالات ', href: ' /faq ' }] }
          : column,
      ),
    });

    expect(payload.columns[0]).toEqual({
      title: 'راهنما',
      links: [{ label: 'سوالات', href: '/faq' }],
    });
  });
});
