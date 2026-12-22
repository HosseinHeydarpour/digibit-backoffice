import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { environment } from '@env/environment';
import type { Page } from '@shared/models';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';

import type {
  BlogCategory,
  BlogComment,
  BlogCommentQuery,
  BlogLinkTarget,
  BlogMediaAsset,
  BlogPost,
  BlogPostInput,
  BlogPostListItem,
  BlogPostQuery,
} from '../models/blog.model';

const POSTS_PATH = '/admin/blog/posts';
const CATEGORIES_PATH = '/admin/blog/categories';
const COMMENTS_PATH = '/admin/blog/comments';

function millis(value: string | number | null): number {
  return value === null ? 0 : typeof value === 'number' ? value : Date.parse(value) || 0;
}

function optionalMillis(value: string | number | null): number | null {
  return value === null ? null : millis(value);
}

type PostRaw = Omit<BlogPost, 'publishedAtUtc' | 'createdAt' | 'updatedAt' | 'commentsPending'> & {
  publishedAtUtc: string | number | null;
  createdAt: string | number;
  updatedAt: string | number | null;
  commentsPending?: number;
};

type CommentRaw = Omit<BlogComment, 'createdAt' | 'repliedAtUtc'> & {
  createdAt: string | number;
  repliedAtUtc: string | number | null;
};

type MediaRaw = Omit<BlogMediaAsset, 'createdAt'> & { createdAt: string | number };

function mapPost(raw: PostRaw): BlogPost {
  return {
    ...raw,
    coverMediaAssetId: raw.coverMediaAssetId ?? null,
    coverImageAlt: raw.coverImageAlt ?? null,
    seoTitle: raw.seoTitle ?? '',
    seoDescription: raw.seoDescription ?? '',
    relatedPosts: raw.relatedPosts ?? [],
    publishedAtUtc: optionalMillis(raw.publishedAtUtc),
    createdAt: millis(raw.createdAt),
    updatedAt: optionalMillis(raw.updatedAt),
    commentsPending: raw.commentsPending ?? 0,
  };
}

function mapListRow(raw: PostRaw): BlogPostListItem {
  const post = mapPost({
    ...raw,
    contentHtml: '',
    rowVersion: '',
    categoryId: '',
    readingMinutes: 0,
    relatedPosts: [],
  });

  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    summary: post.summary,
    coverImageUrl: post.coverImageUrl,
    authorName: post.authorName,
    status: post.status,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    effectiveStatus: post.effectiveStatus,
    publishedAtUtc: post.publishedAtUtc,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    category: post.category,
    commentsPending: post.commentsPending,
  };
}

function mapComment(raw: CommentRaw): BlogComment {
  return {
    ...raw,
    adminReply: raw.adminReply ?? null,
    createdAt: millis(raw.createdAt),
    repliedAtUtc: optionalMillis(raw.repliedAtUtc),
  };
}

/**
 * The blog API (BO-L09..L13).
 *
 * Dates arrive as ISO strings and travel back as ISO, while the panel's model
 * keeps UTC milliseconds (ARCHITECTURE.md §5). That translation lives here and
 * nowhere else, so the list, the form and the scheduler cannot disagree.
 */
@Injectable({ providedIn: 'root' })
export class BlogService {
  private readonly api = inject(ApiService);

  list(query: BlogPostQuery): Observable<Page<BlogPostListItem>> {
    return this.api
      .getPage<PostRaw>(POSTS_PATH, {
        q: query.q?.trim(),
        status: query.status,
        categoryId: query.categoryId,
        page: query.page,
        pageSize: query.pageSize,
      })
      .pipe(map((page) => ({ ...page, items: page.items.map(mapListRow) })));
  }

  get(id: string): Observable<BlogPost> {
    return this.api.get<PostRaw>(`${POSTS_PATH}/${encodeURIComponent(id)}`).pipe(map(mapPost));
  }

  create(input: BlogPostInput): Observable<BlogPost> {
    return this.api.post<PostRaw>(POSTS_PATH, input).pipe(map(mapPost));
  }

  update(id: string, input: BlogPostInput): Observable<BlogPost> {
    return this.api
      .put<PostRaw>(`${POSTS_PATH}/${encodeURIComponent(id)}`, input)
      .pipe(map(mapPost));
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`${POSTS_PATH}/${encodeURIComponent(id)}`);
  }

  publish(id: string): Observable<unknown> {
    return this.api.patch<unknown>(`${POSTS_PATH}/${encodeURIComponent(id)}/publish`, {});
  }

  unpublish(id: string): Observable<unknown> {
    return this.api.patch<unknown>(`${POSTS_PATH}/${encodeURIComponent(id)}/unpublish`, {});
  }

  schedule(id: string, publishedAtUtc: string): Observable<unknown> {
    return this.api.patch<unknown>(`${POSTS_PATH}/${encodeURIComponent(id)}/schedule`, {
      publishedAtUtc,
    });
  }

  categories(): Observable<BlogCategory[]> {
    return this.api.get<BlogCategory[]>(CATEGORIES_PATH);
  }

  publicCategories(): Observable<BlogCategory[]> {
    return this.api.get<BlogCategory[]>('/blog/categories');
  }

  createCategory(input: {
    name: string;
    slug: string;
    displayOrder: number;
    isActive: boolean;
  }): Observable<BlogCategory> {
    // POST answers only id/name/slug; the other three are what we just sent.
    return this.api.post<Pick<BlogCategory, 'id' | 'name' | 'slug'>>(CATEGORIES_PATH, input).pipe(
      map((created) => ({
        ...created,
        displayOrder: input.displayOrder,
        isActive: input.isActive,
        postCount: 0,
      })),
    );
  }

  updateCategory(
    id: string,
    input: { name: string; slug: string; displayOrder: number; isActive: boolean },
  ): Observable<BlogCategory> {
    return this.api.put<BlogCategory>(`${CATEGORIES_PATH}/${encodeURIComponent(id)}`, input);
  }

  removeCategory(id: string): Observable<void> {
    return this.api.delete<void>(`${CATEGORIES_PATH}/${encodeURIComponent(id)}`);
  }

  comments(query: BlogCommentQuery): Observable<Page<BlogComment>> {
    return this.api
      .getPage<CommentRaw>(COMMENTS_PATH, {
        status: query.status,
        postId: query.postId,
        page: query.page,
        pageSize: query.pageSize,
      })
      .pipe(map((page) => ({ ...page, items: page.items.map(mapComment) })));
  }

  pendingComments(): Observable<number> {
    return this.api
      .get<{ count: number }>(`${COMMENTS_PATH}/pending-count`)
      .pipe(map((answer) => answer.count ?? 0));
  }

  approveComment(id: string): Observable<unknown> {
    return this.api.patch<unknown>(`${COMMENTS_PATH}/${encodeURIComponent(id)}/approve`, {});
  }

  rejectComment(id: string): Observable<unknown> {
    return this.api.patch<unknown>(`${COMMENTS_PATH}/${encodeURIComponent(id)}/reject`, {});
  }

  replyToComment(id: string, adminReply: string): Observable<unknown> {
    return this.api.post<unknown>(`${COMMENTS_PATH}/${encodeURIComponent(id)}/reply`, {
      adminReply,
    });
  }

  media(query = '', page = 1): Observable<Page<BlogMediaAsset>> {
    return this.api.getPage<MediaRaw>('/media', { query: query.trim(), page, pageSize: 24 }).pipe(
      map((result) => ({
        ...result,
        items: result.items.map((asset) => ({ ...asset, createdAt: millis(asset.createdAt) })),
      })),
    );
  }

  uploadMedia(file: File): Observable<BlogMediaAsset> {
    const body = new FormData();
    body.append('file', file);
    body.append('context', 'content');

    return this.api
      .post<MediaRaw>('/media', body)
      .pipe(map((asset) => ({ ...asset, createdAt: millis(asset.createdAt) })));
  }

  /** The public URL a published article opens in a new tab. */
  siteUrl(slug: string): string {
    return `${environment.SITE_URL}/blog/${slug}`;
  }

  /**
   * Internal-link candidates for the article editor: matching products,
   * active categories and already-published articles. Each request fails
   * alone so one unavailable source never hides the others.
   */
  searchLinkTargets(query: string): Observable<readonly BlogLinkTarget[]> {
    const term = query.trim();

    const categories$ = this.api
      .get<readonly { id: string; name: string; slug: string; isActive?: boolean }[]>('/categories')
      .pipe(
        map((rows) =>
          rows
            .filter((row) => row.isActive !== false && (term === '' || row.name.includes(term)))
            .slice(0, 10)
            .map<BlogLinkTarget>((row) => ({
              id: row.id,
              label: row.name,
              url: `/category/${row.slug}`,
              kind: 'category',
            })),
        ),
        catchError(() => of([])),
      );

    if (term === '') {
      return categories$;
    }

    const products$ = this.api
      .getPage<{ id: string; name: string; slug: string }>('/products', {
        query: term,
        includeInactive: 'true',
        page: 1,
        pageSize: 8,
      })
      .pipe(
        map((page) =>
          page.items
            .filter((item) => item.slug)
            .map<BlogLinkTarget>((item) => ({
              id: item.id,
              label: item.name,
              url: `/product/${item.slug}`,
              kind: 'product',
            })),
        ),
        catchError(() => of([])),
      );

    const posts$ = this.api
      .getPage<{
        id: string;
        title: string;
        slug: string;
        status?: string;
        effectiveStatus?: string;
      }>('/admin/blog/posts', { q: term, page: 1, pageSize: 8 })
      .pipe(
        map((page) =>
          page.items
            .filter((item) => item.slug && (item.effectiveStatus ?? item.status) === 'published')
            .map<BlogLinkTarget>((item) => ({
              id: item.id,
              label: item.title,
              url: `/blog/${item.slug}`,
              kind: 'post',
            })),
        ),
        catchError(() => of([])),
      );

    return forkJoin([products$, categories$, posts$]).pipe(
      map(([products, categories, posts]) => [...products, ...categories, ...posts]),
    );
  }
}
