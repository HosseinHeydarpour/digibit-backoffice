/**
 * Permission strings use the `<module>.<action>` format from ARCHITECTURE.md §6.
 *
 * Declared as a union rather than `string` on purpose: a misspelled permission
 * in MENU would otherwise never match a real grant, and because a missing
 * permission means "public", the item would render for everyone. Typing it
 * turns that silent privilege escalation into a compile error.
 */
export type Permission =
  | 'products.view'
  | 'orders.view'
  | 'payments.view'
  | 'payments.manage'
  | 'payments.refund'
  | 'customers.view'
  | 'customers.block'
  | 'coupons.view'
  | 'coupons.manage'
  | 'shipping.view'
  | 'shipping.manage'
  | 'content.view'
  | 'content.manage'
  | 'comments.view'
  | 'comments.moderate'
  | 'blog.view'
  | 'blog.manage'
  | 'blog.publish'
  | 'tickets.view'
  | 'tickets.manage'
  | 'chat.view'
  | 'chat.manage'
  | 'contacts.manage'
  | 'admins.manage'
  | 'media.manage'
  | 'reports.view'
  | 'settings.write';

/** Server-enabled features a menu item can require (see `FEATURES`). */
export type Feature = 'analytics';

export interface MenuItem {
  readonly label: string;
  readonly icon: string;
  readonly routerLink: string;
  /**
   * Omitted means the item is visible to every authenticated user — that is
   * how «پیشخوان» stays reachable for a role with no grants at all.
   */
  readonly permission?: Permission;

  /** Server-enabled feature required before this item renders. */
  readonly feature?: Feature;
}

export interface MenuGroup {
  readonly label: string;
  readonly items: readonly MenuItem[];
}
