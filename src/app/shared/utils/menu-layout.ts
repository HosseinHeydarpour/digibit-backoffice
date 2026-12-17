// src/app/shared/utils/menu-layout.ts
//
// Pure editing, validation and payload helpers for the header/footer menu
// editor. Kept outside the components so specs can drive every rule directly.

import type { MenuLinkTargets } from '../models';
import type {
  FooterColumn,
  FooterLink,
  FooterTextField,
  FooterTexts,
  HeaderMenuItem,
  MenuIcon,
  MenuLayout,
} from '../models/menu.model';

export const HEADER_ITEMS_MAX = 10;
export const HEADER_LABEL_MAX = 80;
export const FOOTER_COLUMN_COUNT = 4;
export const FOOTER_TITLE_MAX = 80;
export const FOOTER_LINK_LABEL_MAX = 80;
export const FOOTER_LINKS_MAX = 12;

export const MENU_ICON_OPTIONS: readonly { readonly label: string; readonly value: MenuIcon }[] = [
  { label: 'خانه', value: 'home' },
  { label: 'سوال', value: 'question' },
  { label: 'تیکت', value: 'ticket' },
  { label: 'وبلاگ', value: 'blog' },
  { label: 'تماس', value: 'phone' },
  { label: 'پیوند', value: 'link' },
  { label: 'کاربر', value: 'user' },
  { label: 'فروشگاه', value: 'shop' },
  { label: 'سبد خرید', value: 'cart' },
];

/** Stroke paths mirrored from `_HeaderMenuIcon.cshtml` for the icon picker. */
export const MENU_ICON_PATHS: Readonly<Record<MenuIcon, string>> = {
  home: 'm2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25',
  question:
    'M15.182 15.182a4.5 4.5 0 0 1-6.364 0M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.75 9.75c0 .414-.168.75-.375.75S9 10.164 9 9.75 9.168 9 9.375 9s.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Z',
  ticket:
    'M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3m-6-9h15a.75.75 0 0 1 .75.75v12a.75.75 0 0 1-.75.75h-15a.75.75 0 0 1-.75-.75v-12A.75.75 0 0 1 4.5 6Z',
  blog: 'M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 0 1-2.25 2.25M16.5 7.5V18a2.25 2.25 0 0 0 2.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 0 0 2.25 2.25h13.5M6 7.5h3v3H6v-3Z',
  phone:
    'M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z',
  link: 'M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244',
  user: 'M17.982 18.725A7.488 7.488 0 0 0 12 15.75a7.488 7.488 0 0 0-5.982 2.975m11.963 0a9 9 0 1 0-11.963 0m11.963 0A8.966 8.966 0 0 1 12 21a8.966 8.966 0 0 1-5.982-2.275M15 9.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  shop: 'M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z',
  cart: 'M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z',
};

export const FOOTER_TEXT_LIMITS: Readonly<Record<FooterTextField, number>> = {
  hours: 200,
  aboutTitle: 200,
  aboutBody: 1000,
  copyright: 500,
  credit: 200,
};

export const FOOTER_TEXT_FIELDS: readonly {
  readonly key: FooterTextField;
  readonly label: string;
  readonly multiline: boolean;
}[] = [
  { key: 'hours', label: 'متن ساعت پاسخگویی', multiline: false },
  { key: 'aboutTitle', label: 'عنوان معرفی فروشگاه', multiline: false },
  { key: 'aboutBody', label: 'متن معرفی فروشگاه', multiline: true },
  { key: 'copyright', label: 'متن کپی‌رایت', multiline: true },
  { key: 'credit', label: 'متن طراحی و توسعه', multiline: false },
];

export const EMPTY_FOOTER_TEXTS: FooterTexts = {
  hours: '',
  aboutTitle: '',
  aboutBody: '',
  copyright: '',
  credit: '',
};

export function isFooterTextField(value: unknown): value is FooterTextField {
  return FOOTER_TEXT_FIELDS.some((field) => field.key === value);
}

const MENU_ICONS = new Set<string>(MENU_ICON_OPTIONS.map((option) => option.value));

export const FALLBACK_LINK_TARGETS: readonly { label: string; value: string }[] = [
  { label: 'خانه', value: '/' },
  { label: 'همه محصولات', value: '/products' },
  { label: 'وبلاگ', value: '/blog' },
  { label: 'سوالات متداول', value: '/faq' },
  { label: 'تماس با ما', value: '/contact' },
  { label: 'سبد خرید', value: '/cart' },
  { label: 'ورود / ثبت‌نام', value: '/login' },
  { label: 'پروفایل من', value: '/profile' },
  { label: 'پیگیری سفارش', value: '/profile/orders' },
  { label: 'تیکت پشتیبانی', value: '/profile/tickets' },
];

/** Deep copy, so a draft never mutates the saved baseline. */
export function cloneMenus(layout: MenuLayout): MenuLayout {
  return {
    header: {
      items: layout.header.items.map((item) => ({ ...item })),
    },
    footer: {
      columns: layout.footer.columns.map((column) => ({
        title: column.title,
        links: column.links.map((link) => ({ label: link.label, href: link.href })),
      })),
      texts: { ...layout.footer.texts },
    },
  };
}

function mapHeaderItem(
  layout: MenuLayout,
  index: number,
  update: (item: HeaderMenuItem) => HeaderMenuItem,
): MenuLayout {
  return {
    ...layout,
    header: {
      items: layout.header.items.map((item, itemIndex) =>
        itemIndex === index ? update(item) : item,
      ),
    },
  };
}

function mapFooterColumn(
  layout: MenuLayout,
  index: number,
  update: (column: FooterColumn) => FooterColumn,
): MenuLayout {
  return {
    ...layout,
    footer: {
      ...layout.footer,
      columns: layout.footer.columns.map((column, columnIndex) =>
        columnIndex === index ? update(column) : column,
      ),
    },
  };
}

function mapFooterLink(
  layout: MenuLayout,
  columnIndex: number,
  linkIndex: number,
  update: (link: FooterLink) => FooterLink,
): MenuLayout {
  return mapFooterColumn(layout, columnIndex, (column) => ({
    ...column,
    links: column.links.map((link, index) => (index === linkIndex ? update(link) : link)),
  }));
}

export function setHeaderLabel(layout: MenuLayout, index: number, label: string): MenuLayout {
  return mapHeaderItem(layout, index, (item) => ({ ...item, label }));
}

export function setHeaderHref(layout: MenuLayout, index: number, href: string): MenuLayout {
  return mapHeaderItem(layout, index, (item) => ({ ...item, href: href ?? '' }));
}

export function setHeaderIcon(layout: MenuLayout, index: number, icon: MenuIcon): MenuLayout {
  return mapHeaderItem(layout, index, (item) => ({ ...item, icon }));
}

export function addHeaderItem(layout: MenuLayout): MenuLayout {
  if (layout.header.items.length >= HEADER_ITEMS_MAX) {
    return layout;
  }

  return {
    ...layout,
    header: {
      items: [...layout.header.items, { label: '', href: '', icon: 'link' }],
    },
  };
}

export function removeHeaderItem(layout: MenuLayout, index: number): MenuLayout {
  return {
    ...layout,
    header: {
      items: layout.header.items.filter((_, itemIndex) => itemIndex !== index),
    },
  };
}

export function moveHeaderItem(layout: MenuLayout, from: number, to: number): MenuLayout {
  const items = layout.header.items;

  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return layout;
  }

  const next = items.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);

  return { ...layout, header: { items: next } };
}

export function setColumnTitle(layout: MenuLayout, columnIndex: number, title: string): MenuLayout {
  return mapFooterColumn(layout, columnIndex, (column) => ({ ...column, title }));
}

export function setLinkLabel(
  layout: MenuLayout,
  columnIndex: number,
  linkIndex: number,
  label: string,
): MenuLayout {
  return mapFooterLink(layout, columnIndex, linkIndex, (link) => ({ ...link, label }));
}

export function setLinkHref(
  layout: MenuLayout,
  columnIndex: number,
  linkIndex: number,
  href: string,
): MenuLayout {
  return mapFooterLink(layout, columnIndex, linkIndex, (link) => ({
    ...link,
    href: href ?? '',
  }));
}

export function addLink(layout: MenuLayout, columnIndex: number): MenuLayout {
  return mapFooterColumn(layout, columnIndex, (column) =>
    column.links.length >= FOOTER_LINKS_MAX
      ? column
      : { ...column, links: [...column.links, { label: '', href: '' }] },
  );
}

export function removeLink(layout: MenuLayout, columnIndex: number, linkIndex: number): MenuLayout {
  return mapFooterColumn(layout, columnIndex, (column) => ({
    ...column,
    links: column.links.filter((_, index) => index !== linkIndex),
  }));
}

export function setFooterText(
  layout: MenuLayout,
  field: FooterTextField,
  value: string,
): MenuLayout {
  return {
    ...layout,
    footer: {
      ...layout.footer,
      texts: { ...layout.footer.texts, [field]: value },
    },
  };
}

export function headerLabelKey(index: number): string {
  return `header.items[${index}].label`;
}

export function headerHrefKey(index: number): string {
  return `header.items[${index}].href`;
}

export function headerIconKey(index: number): string {
  return `header.items[${index}].icon`;
}

export function footerTitleKey(columnIndex: number): string {
  return `footer.columns[${columnIndex}].title`;
}

export function footerLinkLabelKey(columnIndex: number, linkIndex: number): string {
  return `footer.columns[${columnIndex}].links[${linkIndex}].label`;
}

export function footerLinkHrefKey(columnIndex: number, linkIndex: number): string {
  return `footer.columns[${columnIndex}].links[${linkIndex}].href`;
}

export function footerTextKey(field: FooterTextField): string {
  return `footer.texts.${field}`;
}

/** Client-side field errors keyed exactly like the unified server `fields`. */
export function menusErrors(layout: MenuLayout): Readonly<Record<string, string>> {
  const errors: Record<string, string> = {};

  if (layout.header.items.length > HEADER_ITEMS_MAX) {
    errors['header.items'] = `منوی هدر حداکثر ${HEADER_ITEMS_MAX} آیتم داشته باشد.`;
  }

  layout.header.items.forEach((item, index) => {
    const label = item.label.trim();
    const href = item.href.trim();

    if (label.length === 0) {
      errors[headerLabelKey(index)] = 'عنوان منو الزامی است.';
    } else if (label.length > HEADER_LABEL_MAX) {
      errors[headerLabelKey(index)] = `عنوان منو حداکثر ${HEADER_LABEL_MAX} کاراکتر باشد.`;
    }

    if (href.length === 0) {
      errors[headerHrefKey(index)] = 'انتخاب صفحه برای منو الزامی است.';
    } else if (!href.startsWith('/')) {
      errors[headerHrefKey(index)] = 'لینک منو باید یکی از صفحات داخلی سایت باشد.';
    }

    if (!MENU_ICONS.has(item.icon)) {
      errors[headerIconKey(index)] = 'آیکون انتخاب‌شده معتبر نیست.';
    }
  });

  if (layout.footer.columns.length !== FOOTER_COLUMN_COUNT) {
    errors['footer.columns'] = `فوتر باید دقیقاً ${FOOTER_COLUMN_COUNT} ستون داشته باشد.`;
  }

  layout.footer.columns.forEach((column, columnIndex) => {
    const title = column.title.trim();

    if (title.length === 0) {
      errors[footerTitleKey(columnIndex)] = 'تیتر ستون الزامی است.';
    } else if (title.length > FOOTER_TITLE_MAX) {
      errors[footerTitleKey(columnIndex)] = `تیتر ستون حداکثر ${FOOTER_TITLE_MAX} کاراکتر باشد.`;
    }

    if (column.links.length > FOOTER_LINKS_MAX) {
      errors[`footer.columns[${columnIndex}].links`] =
        `هر ستون حداکثر ${FOOTER_LINKS_MAX} لینک داشته باشد.`;
    }

    column.links.forEach((link, linkIndex) => {
      const label = link.label.trim();
      const href = link.href.trim();

      if (label.length === 0) {
        errors[footerLinkLabelKey(columnIndex, linkIndex)] = 'عنوان منو الزامی است.';
      } else if (label.length > FOOTER_LINK_LABEL_MAX) {
        errors[footerLinkLabelKey(columnIndex, linkIndex)] =
          `عنوان منو حداکثر ${FOOTER_LINK_LABEL_MAX} کاراکتر باشد.`;
      }

      if (href.length === 0) {
        errors[footerLinkHrefKey(columnIndex, linkIndex)] = 'انتخاب صفحه برای منو الزامی است.';
      } else if (!href.startsWith('/')) {
        errors[footerLinkHrefKey(columnIndex, linkIndex)] =
          'لینک منو باید یکی از صفحات داخلی سایت باشد.';
      }
    });
  });

  for (const field of FOOTER_TEXT_FIELDS) {
    const text = layout.footer.texts[field.key].trim();
    const limit = FOOTER_TEXT_LIMITS[field.key];

    if (text.length === 0) {
      errors[footerTextKey(field.key)] = `${field.label} الزامی است.`;
    } else if (text.length > limit) {
      errors[footerTextKey(field.key)] = `${field.label} حداکثر ${limit} کاراکتر باشد.`;
    }
  }

  return errors;
}

export function menusSignature(layout: MenuLayout): string {
  return JSON.stringify({
    header: layout.header.items.map((item) => [item.label.trim(), item.href.trim(), item.icon]),
    footer: layout.footer.columns.map((column) => [
      column.title.trim(),
      column.links.map((link) => [link.label.trim(), link.href.trim()]),
    ]),
    texts: FOOTER_TEXT_FIELDS.map((field) => layout.footer.texts[field.key].trim()),
  });
}

export function isMenusDirty(baseline: MenuLayout | null, current: MenuLayout): boolean {
  return baseline !== null && menusSignature(baseline) !== menusSignature(current);
}

/** Trimmed copy the unified PUT endpoint receives. */
export function toMenusPayload(layout: MenuLayout): MenuLayout {
  return {
    header: {
      items: layout.header.items.map((item) => ({
        label: item.label.trim(),
        href: item.href.trim(),
        icon: item.icon,
      })),
    },
    footer: {
      columns: layout.footer.columns.map((column) => ({
        title: column.title.trim(),
        links: column.links.map((link) => ({
          label: link.label.trim(),
          href: link.href.trim(),
        })),
      })),
      texts: {
        hours: layout.footer.texts.hours.trim(),
        aboutTitle: layout.footer.texts.aboutTitle.trim(),
        aboutBody: layout.footer.texts.aboutBody.trim(),
        copyright: layout.footer.texts.copyright.trim(),
        credit: layout.footer.texts.credit.trim(),
      },
    },
  };
}

/** Flattens the live storefront targets into select options. */
export function linkTargetOptions(
  targets: MenuLinkTargets | null,
): { label: string; value: string }[] {
  if (targets === null) {
    return FALLBACK_LINK_TARGETS.map((target) => ({ ...target }));
  }

  return [
    ...targets.fixedTargets,
    ...targets.pages,
    ...targets.categories,
    ...targets.products,
    ...targets.blogCategories,
    ...targets.blogPosts,
  ].map((target) => ({ label: target.label, value: target.value }));
}
