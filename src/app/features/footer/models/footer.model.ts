// src/app/features/footer/models/footer.model.ts
// Types only for the editable footer layout and the live link targets.

/** One footer menu item. */
export interface FooterLink {
  readonly label: string;
  readonly href: string;
}

/** One footer column with its heading and ordered links. */
export interface FooterColumn {
  readonly title: string;
  readonly links: readonly FooterLink[];
}

/** The four-column footer layout returned by `/admin/footer`. */
export interface FooterLayout {
  readonly columns: readonly FooterColumn[];
}

/** One selectable internal page target. */
export interface FooterLinkTarget {
  readonly label: string;
  readonly value: string;
}

/** Response of the shared storefront link-target endpoint. */
export interface FooterLinkTargets {
  readonly fixedTargets: readonly FooterLinkTarget[];
  readonly categories: readonly FooterLinkTarget[];
  readonly products: readonly FooterLinkTarget[];
  readonly pages: readonly FooterLinkTarget[];
  readonly blogCategories: readonly FooterLinkTarget[];
  readonly blogPosts: readonly FooterLinkTarget[];
}
