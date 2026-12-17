// src/app/shared/utils/menu-layout.ts
//
// Pure editing, validation and payload helpers for the header/footer menu
// editor. Kept outside the components so specs can drive every rule directly.

import type { MenuLinkTargets } from '../models';
import type {
  FooterColumn,
  FooterLink,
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

  return errors;
}

export function menusSignature(layout: MenuLayout): string {
  return JSON.stringify({
    header: layout.header.items.map((item) => [item.label.trim(), item.href.trim(), item.icon]),
    footer: layout.footer.columns.map((column) => [
      column.title.trim(),
      column.links.map((link) => [link.label.trim(), link.href.trim()]),
    ]),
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
