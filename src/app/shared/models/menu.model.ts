// src/app/shared/models/menu.model.ts
// Types for the editable site header/footer menus and the live link targets.

/** The icon keys the header menu and the panel can render. */
export type MenuIcon =
  'home' | 'question' | 'ticket' | 'blog' | 'phone' | 'link' | 'user' | 'shop' | 'cart';

/** One header menu item. */
export interface HeaderMenuItem {
  readonly label: string;
  readonly href: string;
  readonly icon: MenuIcon;
}

/** The ordered header menu items. */
export interface HeaderLayout {
  readonly items: readonly HeaderMenuItem[];
}

/** One footer menu item. */
export interface FooterLink {
  readonly label: string;
  readonly href: string;
}

/** How a footer column renders: an ordered menu or the social-media icon row. */
export type FooterColumnKind = 'links' | 'social';

/** The social networks the footer social column supports. */
export type FooterSocialNetwork =
  'instagram' | 'bale' | 'whatsapp' | 'aparat' | 'telegram' | 'linkedin';

/** One filled social shortcut of the social column; an empty link is not stored. */
export interface FooterSocialLink {
  readonly network: FooterSocialNetwork;
  readonly href: string;
}

/** One footer column with its heading, links and enabled flag. */
export interface FooterColumn {
  readonly title: string;
  readonly links: readonly FooterLink[];
  readonly isEnabled: boolean;
  readonly kind: FooterColumnKind;
  readonly social: readonly FooterSocialLink[];
}

/** The static footer texts the inline preview editor can change. */
export type FooterTextField = 'hours' | 'aboutTitle' | 'aboutBody' | 'copyright' | 'credit';

/** The editable static copy rendered around the footer columns. */
export interface FooterTexts {
  readonly hours: string;
  readonly aboutTitle: string;
  readonly aboutBody: string;
  readonly copyright: string;
  readonly credit: string;
}

/** The four-column footer layout and its editable static texts. */
export interface FooterLayout {
  readonly columns: readonly FooterColumn[];
  readonly texts: FooterTexts;
}

/** The unified header and footer layout returned by `/admin/menus`. */
export interface MenuLayout {
  readonly header: HeaderLayout;
  readonly footer: FooterLayout;
}

/** One selectable internal page target. */
export interface MenuLinkTarget {
  readonly label: string;
  readonly value: string;
}

/** Response of the shared storefront link-target endpoint. */
export interface MenuLinkTargets {
  readonly fixedTargets: readonly MenuLinkTarget[];
  readonly categories: readonly MenuLinkTarget[];
  readonly products: readonly MenuLinkTarget[];
  readonly pages: readonly MenuLinkTarget[];
  readonly blogCategories: readonly MenuLinkTarget[];
  readonly blogPosts: readonly MenuLinkTarget[];
}
