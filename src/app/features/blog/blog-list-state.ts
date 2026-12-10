import type { ParamMap } from '@angular/router';

import type { BlogPostFilterStatus, BlogPostQuery } from './models/blog.model';

export const BLOG_PAGE_SIZES = [10, 20, 50] as const;

export type BlogPageSize = (typeof BLOG_PAGE_SIZES)[number];

export interface BlogListState {
  readonly query: string;
  readonly status: BlogPostFilterStatus;
  readonly categoryId: string;
  readonly page: number;
  readonly size: BlogPageSize;
}

export const DEFAULT_BLOG_STATE: BlogListState = {
  query: '',
  status: '',
  categoryId: '',
  page: 1,
  size: 10,
};

const STATUSES: readonly BlogPostFilterStatus[] = ['', 'draft', 'scheduled', 'published'];

export function isBlogPageSize(value: number): value is BlogPageSize {
  return (BLOG_PAGE_SIZES as readonly number[]).includes(value);
}

/**
 * Read the list state out of the URL. Invalid values fall back instead of
 * reaching the API, so a stale bookmark can never send `?status=deleted`.
 */
export function blogStateFromParams(params: ParamMap): BlogListState {
  const status = (params.get('status') ?? '') as BlogPostFilterStatus;
  const rawSize = Number(params.get('size'));
  const rawPage = Number(params.get('page'));

  return {
    query: (params.get('q') ?? '').trim(),
    status: STATUSES.includes(status) ? status : '',
    categoryId: params.get('category') ?? '',
    page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
    size: isBlogPageSize(rawSize) ? rawSize : DEFAULT_BLOG_STATE.size,
  };
}

export function blogStateToQuery(state: BlogListState): BlogPostQuery {
  return {
    q: state.query || undefined,
    status: state.status || undefined,
    categoryId: state.categoryId || undefined,
    page: state.page,
    pageSize: state.size,
  };
}

/** Defaults are removed so a clean list stays `/blog`. */
export function blogStateToQueryParams(state: BlogListState): Record<string, string | null> {
  return {
    q: state.query.trim() || null,
    status: state.status || null,
    category: state.categoryId || null,
    page: state.page > 1 ? String(state.page) : null,
    size: state.size === DEFAULT_BLOG_STATE.size ? null : String(state.size),
  };
}

export function blogStateEqual(a: BlogListState, b: BlogListState): boolean {
  return (
    a.query === b.query &&
    a.status === b.status &&
    a.categoryId === b.categoryId &&
    a.page === b.page &&
    a.size === b.size
  );
}
