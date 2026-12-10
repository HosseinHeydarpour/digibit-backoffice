import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard';

import { BlogCategories } from './blog-categories/blog-categories';
import { BlogComments } from './blog-comments/blog-comments';
import { BlogForm } from './blog-form/blog-form';
import { blogPostResolver } from './blog-form/blog-post.resolver';
import { BlogList } from './blog-list/blog-list';

/**
 * The blog module's routes (BO-L09..L13), lazy-loaded as one chunk.
 *
 * Literal paths sit above `:id/edit` so `/blog/categories` and `/blog/comments`
 * are never read as an article id. The list and the two sub-pages only need
 * `blog.view`; the form needs `blog.manage`, and publishing is gated by a
 * separate `blog.publish` check inside the page and on the server.
 */
export const BLOG_ROUTES: Routes = [
  {
    path: '',
    component: BlogList,
    title: 'وبلاگ',
    data: { title: 'وبلاگ', breadcrumb: 'وبلاگ', permission: 'blog.view' },
  },
  {
    path: 'categories',
    component: BlogCategories,
    title: 'دسته‌بندی مقالات',
    data: {
      title: 'دسته‌بندی مقالات',
      breadcrumb: 'دسته‌بندی مقالات',
      permission: 'blog.view',
    },
  },
  {
    path: 'comments',
    component: BlogComments,
    title: 'دیدگاه‌های وبلاگ',
    data: {
      title: 'دیدگاه‌های وبلاگ',
      breadcrumb: 'دیدگاه‌های وبلاگ',
      permission: 'blog.view',
    },
  },
  {
    path: 'new',
    component: BlogForm,
    title: 'مقالهٔ جدید',
    canDeactivate: [unsavedChangesGuard],
    data: { title: 'مقالهٔ جدید', breadcrumb: 'مقالهٔ جدید', permission: 'blog.manage' },
  },
  {
    path: ':id/edit',
    component: BlogForm,
    title: 'ویرایش مقاله',
    canDeactivate: [unsavedChangesGuard],
    runGuardsAndResolvers: 'always',
    resolve: { edit: blogPostResolver },
    data: { title: 'ویرایش مقاله', breadcrumb: 'ویرایش مقاله', permission: 'blog.manage' },
  },
];
