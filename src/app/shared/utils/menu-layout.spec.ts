import type { MenuIcon, MenuLayout } from '../models/menu.model';

import {
  HEADER_ITEMS_MAX,
  FOOTER_COLUMNS_MAX,
  FOOTER_LINKS_MAX,
  MENU_ICON_OPTIONS,
  MENU_ICON_PATHS,
  addFooterColumn,
  addHeaderItem,
  addLink,
  cloneMenus,
  footerKindKey,
  footerLinkHrefKey,
  footerLinkLabelKey,
  footerSocialHrefKey,
  footerTitleKey,
  headerHrefKey,
  headerIconKey,
  headerLabelKey,
  isFooterTextField,
  isMenusDirty,
  linkTargetOptions,
  menusErrors,
  moveFooterColumn,
  moveHeaderItem,
  removeFooterColumn,
  removeHeaderItem,
  removeLink,
  setColumnEnabled,
  setColumnTitle,
  setFooterText,
  setHeaderHref,
  setHeaderIcon,
  setHeaderLabel,
  setLinkHref,
  setLinkLabel,
  setSocialHref,
  socialHref,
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
        {
          title: 'راهنما',
          links: [{ label: 'سوالات', href: '/faq' }],
          isEnabled: true,
          kind: 'links',
          social: [],
        },
        {
          title: 'قوانین',
          links: [{ label: 'حریم خصوصی', href: '/page/privacy' }],
          isEnabled: true,
          kind: 'links',
          social: [],
        },
        {
          title: 'درباره',
          links: [{ label: 'تماس', href: '/contact' }],
          isEnabled: true,
          kind: 'links',
          social: [],
        },
        {
          title: 'حساب',
          links: [{ label: 'سبد خرید', href: '/cart' }],
          isEnabled: true,
          kind: 'links',
          social: [],
        },
      ],
      texts: texts(),
    },
  };
}

function texts() {
  return {
    hours: 'هفت روز هفته پاسخگو هستیم.',
    aboutTitle: 'فروشگاه اینترنتی تست',
    aboutBody: 'متن معرفی فروشگاه تست',
    copyright: 'متن کپی‌رایت تست',
    credit: 'طراحی و توسعه تست',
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
          {
            title: ' ',
            links: [{ label: '', href: '' }],
            isEnabled: true,
            kind: 'links',
            social: [],
          },
          {
            title: 'x'.repeat(81),
            links: [{ label: 'لینک', href: 'https://example.com' }],
            isEnabled: true,
            kind: 'links',
            social: [],
          },
          {
            title: 'درباره',
            links: [{ label: 'ی'.repeat(81), href: '/about' }],
            isEnabled: true,
            kind: 'links',
            social: [],
          },
          { title: 'حساب', links: [], isEnabled: true, kind: 'links', social: [] },
        ],
        texts: { ...texts(), credit: ' ' },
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
    expect(errors['footer.texts.credit']).toBeTruthy();
    expect(menusErrors(layout())).toEqual({});
  });

  it('caps footer columns at six and allows only one social column', () => {
    const source = layout();
    const tooMany: MenuLayout = {
      ...source,
      footer: {
        ...source.footer,
        columns: [
          ...source.footer.columns,
          { title: 'الف', links: [], isEnabled: true, kind: 'links', social: [] },
          { title: 'ب', links: [], isEnabled: true, kind: 'links', social: [] },
          { title: 'ج', links: [], isEnabled: true, kind: 'links', social: [] },
        ],
      },
    };

    expect(menusErrors(tooMany)['footer.columns']).toContain(String(FOOTER_COLUMNS_MAX));

    const duplicateSocial: MenuLayout = {
      ...source,
      footer: {
        ...source.footer,
        columns: [
          ...source.footer.columns,
          { title: 'رسانه', links: [], isEnabled: true, kind: 'social', social: [] },
          { title: 'رسانه دوم', links: [], isEnabled: true, kind: 'social', social: [] },
        ],
      },
    };

    expect(menusErrors(duplicateSocial)[footerKindKey(5)]).toBeTruthy();
  });

  it('adds, disables, moves and removes footer columns', () => {
    const source = layout();
    const withSocial = addFooterColumn(source, 'social');

    expect(withSocial.footer.columns).toHaveLength(5);
    expect(withSocial.footer.columns[4].kind).toBe('social');
    expect(withSocial.footer.columns[4].title).toBe('رسانه های خبری ما');
    expect(addFooterColumn(withSocial, 'social')).toBe(withSocial);

    const disabled = setColumnEnabled(withSocial, 1, false);
    expect(disabled.footer.columns[1].isEnabled).toBe(false);
    expect(source.footer.columns[1].isEnabled).toBe(true);

    const moved = moveFooterColumn(disabled, 4, 0);
    expect(moved.footer.columns[0].kind).toBe('social');
    expect(removeFooterColumn(moved, 0).footer.columns).toHaveLength(4);

    let full = layout();
    for (let index = 0; index < FOOTER_COLUMNS_MAX + 2; index++) {
      full = addFooterColumn(full, 'links');
    }
    expect(full.footer.columns).toHaveLength(FOOTER_COLUMNS_MAX);
    expect(addFooterColumn(full, 'links')).toBe(full);
    expect(moveFooterColumn(source, 0, 9)).toBe(source);
    expect(removeFooterColumn(source, 9)).toBe(source);
  });

  it('sets and clears social hrefs and omits empty links from the payload', () => {
    let current = addFooterColumn(layout(), 'social');
    current = setSocialHref(current, 4, 'telegram', ' https://t.me/digibit ');
    current = setSocialHref(current, 4, 'instagram', 'https://instagram.com/digibit');

    expect(socialHref(current.footer.columns[4], 'telegram')).toBe(' https://t.me/digibit ');
    expect(menusErrors(current)).toEqual({});

    const payload = toMenusPayload(current);
    expect(payload.footer.columns[4]).toEqual({
      title: 'رسانه های خبری ما',
      links: [],
      isEnabled: true,
      kind: 'social',
      social: [
        { network: 'instagram', href: 'https://instagram.com/digibit' },
        { network: 'telegram', href: 'https://t.me/digibit' },
      ],
    });

    const cleared = setSocialHref(current, 4, 'telegram', '');
    expect(socialHref(cleared.footer.columns[4], 'telegram')).toBe('');

    const invalid = setSocialHref(current, 4, 'bale', 'javascript:alert(1)');
    expect(menusErrors(invalid)[footerSocialHrefKey(4, 'bale')]).toBeTruthy();
    expect(isMenusDirty(current, cleared)).toBe(true);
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
            ? {
                ...column,
                title: ' راهنما ',
                links: [{ label: ' سوالات ', href: ' /faq ' }],
              }
            : column,
        ),
        texts: { ...texts(), credit: ' طراحی و توسعه ' },
      },
    });

    expect(payload.header.items[0]).toEqual({ label: 'خانه', href: '/', icon: 'home' });
    expect(payload.footer.columns[0]).toEqual({
      title: 'راهنما',
      links: [{ label: 'سوالات', href: '/faq' }],
      isEnabled: true,
      kind: 'links',
      social: [],
    });
    expect(payload.footer.texts.credit).toBe('طراحی و توسعه');
  });

  it('moves header items and ignores out-of-range drops', () => {
    const source = layout();
    const moved = moveHeaderItem(source, 0, 1);

    expect(moved.header.items.map((item) => item.label)).toEqual(['تماس با ما', 'صفحه اصلی']);
    expect(source.header.items.map((item) => item.label)).toEqual(['صفحه اصلی', 'تماس با ما']);
    expect(moveHeaderItem(source, 0, 4)).toBe(source);
    expect(moveHeaderItem(source, -1, 0)).toBe(source);
    expect(moveHeaderItem(source, 1, 1)).toBe(source);
  });

  it('edits a footer text immutably and keeps the dirty signature aware of it', () => {
    const source = layout();
    const edited = setFooterText(source, 'aboutBody', ' متن تازه ');

    expect(edited.footer.texts.aboutBody).toBe(' متن تازه ');
    expect(source.footer.texts.aboutBody).toBe('متن معرفی فروشگاه تست');
    expect(isMenusDirty(source, edited)).toBe(true);
    expect(isMenusDirty(source, setFooterText(source, 'hours', source.footer.texts.hours))).toBe(
      false,
    );
  });

  it('mirrors an icon path for every allowed icon option', () => {
    for (const option of MENU_ICON_OPTIONS) {
      expect(MENU_ICON_PATHS[option.value]).toBeTruthy();
    }
    expect(isFooterTextField('aboutBody')).toBe(true);
    expect(isFooterTextField('unknown')).toBe(false);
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
