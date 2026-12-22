import type { EntityId } from '@shared/models';

export type BlogPostStatus = 'draft' | 'scheduled' | 'published';

export type BlogPostFilterStatus = BlogPostStatus | '';

export interface BlogCategory {
  readonly id: EntityId;
  readonly name: string;
  readonly slug: string;
  readonly displayOrder: number;
  readonly isActive: boolean;
  readonly postCount: number;
}

export interface BlogCategoryRef {
  readonly id: EntityId;
  readonly name: string;
  readonly slug: string;
}

/** One curated related article, in display order. */
export interface BlogRelatedPost {
  readonly id: EntityId;
  readonly title: string;
  readonly slug: string;
  readonly status: BlogPostStatus;
}

/** A product, category or article the writer can link to from the editor. */
export type BlogLinkKind = 'product' | 'category' | 'post';

export interface BlogLinkTarget {
  readonly id: EntityId;
  readonly label: string;
  readonly url: string;
  readonly kind: BlogLinkKind;
}

export interface BlogPostListItem {
  readonly id: EntityId;
  readonly title: string;
  readonly slug: string;
  readonly summary: string;
  readonly coverImageUrl: string | null;
  readonly authorName: string;
  readonly status: BlogPostStatus;
  readonly seoTitle: string;
  readonly seoDescription: string;
  /** `scheduled` whose date has passed reads as `published`. */
  readonly effectiveStatus: BlogPostStatus;
  readonly publishedAtUtc: number | null;
  readonly createdAt: number;
  readonly updatedAt: number | null;
  readonly category: BlogCategoryRef | null;
  readonly commentsPending: number;
}

/** One structured FAQ row; the same text feeds the visible accordion and FAQPage JSON-LD. */
export interface BlogFaq {
  readonly question: string;
  readonly answer: string;
}

/** A product row offered by the product-card picker. */
export interface BlogProductOption {
  readonly id: EntityId;
  readonly label: string;
  readonly slug: string;
}

export interface BlogPost extends BlogPostListItem {
  readonly contentHtml: string;
  readonly coverMediaAssetId: EntityId | null;
  readonly categoryId: EntityId;
  /** Alt of the cover image (U-11); null means the storefront uses the title. */
  readonly coverImageAlt: string | null;
  readonly readingMinutes: number;
  readonly rowVersion: string;
  /** Curated links, already in display order. */
  readonly relatedPosts: readonly BlogRelatedPost[];
  readonly authorBio: string;
  readonly faqs: readonly BlogFaq[];
  readonly takeaways: readonly string[];
}

export interface BlogPostQuery {
  readonly q?: string;
  readonly status?: BlogPostFilterStatus;
  readonly categoryId?: string;
  readonly page: number;
  readonly pageSize: number;
}

/** What create/update sends. Author and reading time stay server-owned. */
export interface BlogPostInput {
  readonly title: string;
  readonly slug: string;
  readonly summary: string;
  readonly contentHtml: string;
  readonly categoryId: string;
  readonly coverMediaAssetId: string | null;
  /** Alt of the cover image (U-11); an empty string clears the stored value. */
  readonly coverImageAlt: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly status: BlogPostStatus;
  readonly publishedAtUtc: string | null;
  readonly rowVersion?: string;
  /** Always sent, even empty, so an edit can clear the links. */
  readonly relatedPostIds: readonly string[];
  /** Empty lets the API keep the signed-in admin's name on create. */
  readonly authorName: string;
  readonly authorBio: string;
  /** Always sent; an empty array clears the stored FAQ block. */
  readonly faqs: readonly BlogFaq[];
  /** Always sent; an empty array clears the stored key-points box. */
  readonly takeaways: readonly string[];
}

export interface BlogMediaAsset {
  readonly id: EntityId;
  readonly fileName: string;
  readonly url: string;
  readonly alt: string | null;
  readonly title: string | null;
  readonly width: number;
  readonly height: number;
  readonly createdAt: number;
}

export interface BlogComment {
  readonly id: EntityId;
  readonly postId: EntityId;
  readonly post: { readonly title: string; readonly slug: string } | null;
  readonly authorName: string;
  readonly authorEmail: string;
  readonly body: string;
  readonly status: 'pending' | 'approved' | 'rejected';
  readonly adminReply: string | null;
  readonly repliedAtUtc: number | null;
  readonly createdAt: number;
}

export interface BlogCommentQuery {
  readonly status: 'pending' | 'approved' | 'rejected' | '';
  readonly postId?: string;
  readonly page: number;
  readonly pageSize: number;
}
