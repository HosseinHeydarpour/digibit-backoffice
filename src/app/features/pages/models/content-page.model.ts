// src/app/features/pages/models/content-page.model.ts
//
// Types only. The slug is editable: the server records a 301 from the old one
// and the storefront follows it, so changing it never burns an incoming link.

export interface ContentPage {
  /** Route key under `/page/`. `contact` and `faq` are reserved. */
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly metaTitle: string;
  readonly metaDescription: string;
  /** UTC milliseconds of the last save. */
  readonly updatedAt: number;
}

/** What the editor sends; the timestamp stays server-owned. */
export interface ContentPageInput {
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly metaTitle: string;
  readonly metaDescription: string;
}
