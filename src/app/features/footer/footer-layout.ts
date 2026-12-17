// src/app/features/footer/footer-layout.ts
//
// Pure editing, validation and payload helpers for the footer page. Keeping
// them outside the component lets the spec drive every rule without TestBed.

import type { FooterColumn, FooterLayout, FooterLink } from './models/footer.model';

export const FOOTER_COLUMN_COUNT = 4;
export const FOOTER_TITLE_MAX = 80;
export const FOOTER_LINK_LABEL_MAX = 80;
export const FOOTER_LINKS_MAX = 12;

/** Deep copy, so a draft never mutates the saved baseline. */
export function cloneFooter(layout: FooterLayout): FooterLayout {
  return {
    columns: layout.columns.map((column) => ({
      title: column.title,
      links: column.links.map((link) => ({ label: link.label, href: link.href })),
    })),
  };
}

function mapColumn(
  layout: FooterLayout,
  index: number,
  update: (column: FooterColumn) => FooterColumn,
): FooterLayout {
  return {
    columns: layout.columns.map((column, columnIndex) =>
      columnIndex === index ? update(column) : column,
    ),
  };
}

function mapLink(
  layout: FooterLayout,
  columnIndex: number,
  linkIndex: number,
  update: (link: FooterLink) => FooterLink,
): FooterLayout {
  return mapColumn(layout, columnIndex, (column) => ({
    ...column,
    links: column.links.map((link, index) => (index === linkIndex ? update(link) : link)),
  }));
}

export function setColumnTitle(
  layout: FooterLayout,
  columnIndex: number,
  title: string,
): FooterLayout {
  return mapColumn(layout, columnIndex, (column) => ({ ...column, title }));
}

export function setLinkLabel(
  layout: FooterLayout,
  columnIndex: number,
  linkIndex: number,
  label: string,
): FooterLayout {
  return mapLink(layout, columnIndex, linkIndex, (link) => ({ ...link, label }));
}

export function setLinkHref(
  layout: FooterLayout,
  columnIndex: number,
  linkIndex: number,
  href: string,
): FooterLayout {
  return mapLink(layout, columnIndex, linkIndex, (link) => ({
    ...link,
    href: href ?? '',
  }));
}

export function addLink(layout: FooterLayout, columnIndex: number): FooterLayout {
  return mapColumn(layout, columnIndex, (column) =>
    column.links.length >= FOOTER_LINKS_MAX
      ? column
      : { ...column, links: [...column.links, { label: '', href: '' }] },
  );
}

export function removeLink(
  layout: FooterLayout,
  columnIndex: number,
  linkIndex: number,
): FooterLayout {
  return mapColumn(layout, columnIndex, (column) => ({
    ...column,
    links: column.links.filter((_, index) => index !== linkIndex),
  }));
}

export function titleKey(columnIndex: number): string {
  return `columns[${columnIndex}].title`;
}

export function linkLabelKey(columnIndex: number, linkIndex: number): string {
  return `columns[${columnIndex}].links[${linkIndex}].label`;
}

export function linkHrefKey(columnIndex: number, linkIndex: number): string {
  return `columns[${columnIndex}].links[${linkIndex}].href`;
}

/** Client-side field errors keyed exactly like the server's `fields` object. */
export function footerErrors(layout: FooterLayout): Readonly<Record<string, string>> {
  const errors: Record<string, string> = {};

  if (layout.columns.length !== FOOTER_COLUMN_COUNT) {
    errors['columns'] = `فوتر باید دقیقاً ${FOOTER_COLUMN_COUNT} ستون داشته باشد.`;
  }

  layout.columns.forEach((column, columnIndex) => {
    const title = column.title.trim();

    if (title.length === 0) {
      errors[titleKey(columnIndex)] = 'تیتر ستون الزامی است.';
    } else if (title.length > FOOTER_TITLE_MAX) {
      errors[titleKey(columnIndex)] = `تیتر ستون حداکثر ${FOOTER_TITLE_MAX} کاراکتر باشد.`;
    }

    if (column.links.length > FOOTER_LINKS_MAX) {
      errors[`columns[${columnIndex}].links`] =
        `هر ستون حداکثر ${FOOTER_LINKS_MAX} لینک داشته باشد.`;
    }

    column.links.forEach((link, linkIndex) => {
      const label = link.label.trim();
      const href = link.href.trim();

      if (label.length === 0) {
        errors[linkLabelKey(columnIndex, linkIndex)] = 'عنوان منو الزامی است.';
      } else if (label.length > FOOTER_LINK_LABEL_MAX) {
        errors[linkLabelKey(columnIndex, linkIndex)] =
          `عنوان منو حداکثر ${FOOTER_LINK_LABEL_MAX} کاراکتر باشد.`;
      }

      if (href.length === 0) {
        errors[linkHrefKey(columnIndex, linkIndex)] = 'انتخاب صفحه برای منو الزامی است.';
      } else if (!href.startsWith('/')) {
        errors[linkHrefKey(columnIndex, linkIndex)] = 'لینک منو باید یکی از صفحات داخلی سایت باشد.';
      }
    });
  });

  return errors;
}

export function footerSignature(layout: FooterLayout): string {
  return JSON.stringify(
    layout.columns.map((column) => [
      column.title.trim(),
      column.links.map((link) => [link.label.trim(), link.href.trim()]),
    ]),
  );
}

export function isFooterDirty(baseline: FooterLayout | null, current: FooterLayout): boolean {
  return baseline !== null && footerSignature(baseline) !== footerSignature(current);
}

/** Trimmed copy the PUT endpoint receives. */
export function toFooterPayload(layout: FooterLayout): FooterLayout {
  return {
    columns: layout.columns.map((column) => ({
      title: column.title.trim(),
      links: column.links.map((link) => ({
        label: link.label.trim(),
        href: link.href.trim(),
      })),
    })),
  };
}
