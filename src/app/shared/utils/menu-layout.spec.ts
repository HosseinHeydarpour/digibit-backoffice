import type { MenuIcon, MenuLayout } from '../models/menu.model';

import {
  HEADER_ITEMS_MAX,
  FOOTER_LINKS_MAX,
  addHeaderItem,
  addLink,
  cloneMenus,
  footerLinkHrefKey,
  footerLinkLabelKey,
  footerTitleKey,
  headerHrefKey,
  headerIconKey,
  headerLabelKey,
  isMenusDirty,
  linkTargetOptions,
  menusErrors,
  removeHeaderItem,
  removeLink,
  setColumnTitle,
  setHeaderHref,
  setHeaderIcon,
  setHeaderLabel,
  setLinkHref,
  setLinkLabel,
  toMenusPayload,
} from './menu-layout';

function layout(): MenuLayout {
  return {
    header: {
      items: [
        { label: 'صفحه اصلی', href: '/', icon: 'home' },
        { label: 'تماس با ما', href: '/contact', icon: 'phone' },
      ],
    },
    footer: {
      columns: [
        { title: 'راهنما', links: [{ label: 'سوالات', href: '/faq' }] },
        { title: 'قوانین', links: [{ label: 'حریم خصوصی', href: '/page/privacy' }] },
        { title: 'درباره', links: [{ label: 'تماس', href: '/contact' }] },
        { title: 'حساب', links: [{ label: 'سبد خرید', href: '/cart' }] },
      ],
    },
  };
}

describe('menu-layout', () => {
  it('clones header items and footer columns without sharing arrays', () => {
    const source = layout();
    const copy = cloneMenus(source);
    const changed = setHeaderHref(copy, 0, '/blog');

    expect(changed.header.items[0].href).toBe('/blog');
    expect(source.header.items[0].href).toBe('/');
    expect(copy).not.toBe(source);
    expect(copy.header.items).not.toBe(source.header.items);
    expect(copy.footer.columns[0].links).not.toBe(source.footer.columns[0].links);
  });

  it('edits header items immutably and caps the list at the server limit', () => {
    const source = layout();
    const relabeled = setHeaderLabel(source, 0, 'خانه');
    const relinked = setHeaderHref(relabeled, 0, '/blog');
    const iconed = setHeaderIcon(relinked, 1, 'ticket');
    const removed = removeHeaderItem(iconed, 0);

    expect(iconed.header.items[0]).toEqual({ label: 'خانه', href: '/blog', icon: 'home' });
    expect(iconed.header.items[1].icon).toBe('ticket');
    expect(source.header.items[1].icon).toBe('phone');
    expect(removed.header.items).toHaveLength(1);
    expect(removed.header.items[0].label).toBe('تماس با ما');

    let full = layout();
    for (let index = 0; index < HEADER_ITEMS_MAX + 2; index++) {
      full = addHeaderItem(full);
    }
    expect(full.header.items).toHaveLength(HEADER_ITEMS_MAX);
    expect(full.header.items[full.header.items.length - 1]).toEqual({
      label: '',
      href: '',
      icon: 'link',
    });
  });

  it('edits footer columns and links immutably', () => {
    const source = layout();
    const renamed = setColumnTitle(source, 1, 'قوانین سایت');
    const relabeled = setLinkLabel(renamed, 0, 0, 'پرسش‌های متداول');
    const relinked = setLinkHref(relabeled, 0, 0, '/blog');

    expect(relinked.footer.columns[1].title).toBe('قوانین سایت');
    expect(relinked.footer.columns[0].links[0]).toEqual({
      label: 'پرسش‌های متداول',
      href: '/blog',
    });
    expect(source.footer.columns[1].title).toBe('قوانین');

    let full = layout();
    for (let index = 0; index < FOOTER_LINKS_MAX + 2; index++) {
      full = addLink(full, 0);
    }
    expect(full.footer.columns[0].links).toHaveLength(FOOTER_LINKS_MAX);

    const removed = removeLink(full, 0, 0);
    expect(removed.footer.columns[0].links).toHaveLength(FOOTER_LINKS_MAX - 1);
    expect(full.footer.columns[0].links).toHaveLength(FOOTER_LINKS_MAX);
  });

  it('reports prefixed field errors for header and footer controls', () => {
    const invalid: MenuLayout = {
      header: {
        items: [
          { label: ' ', href: '/', icon: 'home' },
          { label: 'x'.repeat(81), href: 'https://example.com', icon: 'bad' as MenuIcon },
        ],
      },
      footer: {
        columns: [
          { title: ' ', links: [{ label: '', href: '' }] },
          { title: 'x'.repeat(81), links: [{ label: 'لینک', href: 'https://example.com' }] },
          { title: 'درباره', links: [{ label: 'ی'.repeat(81), href: '/about' }] },
          { title: 'حساب', links: [] },
        ],
      },
    };
    const errors = menusErrors(invalid);

    expect(errors[headerLabelKey(0)]).toBeTruthy();
    expect(errors[headerLabelKey(1)]).toBeTruthy();
    expect(errors[headerHrefKey(1)]).toBeTruthy();
    expect(errors[headerIconKey(1)]).toBeTruthy();
    expect(errors[footerTitleKey(0)]).toBeTruthy();
    expect(errors[footerLinkLabelKey(0, 0)]).toBeTruthy();
    expect(errors[footerLinkHrefKey(0, 0)]).toBeTruthy();
    expect(errors[footerTitleKey(1)]).toBeTruthy();
    expect(errors[footerLinkHrefKey(1, 0)]).toBeTruthy();
    expect(errors[footerLinkLabelKey(2, 0)]).toBeTruthy();
    expect(menusErrors(layout())).toEqual({});
  });

  it('rejects footer shapes that do not have four columns', () => {
    const source = layout();
    const errors = menusErrors({
      ...source,
      footer: { columns: source.footer.columns.slice(0, 3) },
    });

    expect(errors['footer.columns']).toContain('4');
  });

  it('compares trimmed signatures for dirty state', () => {
    const saved = layout();
    const spaced = setHeaderLabel(saved, 0, ' صفحه اصلی ');
    const edited = setHeaderLabel(saved, 0, 'خانه');

    expect(isMenusDirty(saved, spaced)).toBe(false);
    expect(isMenusDirty(saved, edited)).toBe(true);
    expect(isMenusDirty(null, saved)).toBe(false);
  });

  it('trims every field in the payload', () => {
    const payload = toMenusPayload({
      header: {
        items: [{ label: ' خانه ', href: ' / ', icon: 'home' }],
      },
      footer: {
        columns: layout().footer.columns.map((column, index) =>
          index === 0
            ? { title: ' راهنما ', links: [{ label: ' سوالات ', href: ' /faq ' }] }
            : column,
        ),
      },
    });

    expect(payload.header.items[0]).toEqual({ label: 'خانه', href: '/', icon: 'home' });
    expect(payload.footer.columns[0]).toEqual({
      title: 'راهنما',
      links: [{ label: 'سوالات', href: '/faq' }],
    });
  });

  it('builds link options from live targets or the built-in fallback', () => {
    expect(linkTargetOptions(null).some((option) => option.value === '/faq')).toBe(true);

    const options = linkTargetOptions({
      fixedTargets: [{ label: 'خانه', value: '/' }],
      categories: [],
      products: [],
      pages: [{ label: 'صفحه — درباره ما', value: '/page/about' }],
      blogCategories: [],
      blogPosts: [],
    });

    expect(options).toEqual([
      { label: 'خانه', value: '/' },
      { label: 'صفحه — درباره ما', value: '/page/about' },
    ]);
  });
});
