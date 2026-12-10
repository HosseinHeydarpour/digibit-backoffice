import { inject } from '@angular/core';
import { RedirectCommand, Router } from '@angular/router';
import type { ResolveFn } from '@angular/router';
import { ApiError } from '@shared/models';
import { firstValueFrom } from 'rxjs';

import type { BlogPost } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

export type BlogPostEditResult = { readonly post: BlogPost } | { readonly error: string };

export const BLOG_EDIT_ERROR = 'دریافت اطلاعات مقاله ناموفق بود.';

/**
 * Edit-page loader. The form paints saved values on the first frame instead of
 * filling in later over whatever the user already started typing. A missing id
 * is the 404 page; any other failure is a retry block on the form itself.
 */
export const blogPostResolver: ResolveFn<BlogPostEditResult> = async (route) => {
  const blog = inject(BlogService);
  const router = inject(Router);
  const id = route.paramMap.get('id') ?? '';

  try {
    return { post: await firstValueFrom(blog.get(id)) };
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) {
      return new RedirectCommand(router.parseUrl('/404'));
    }

    return { error: BLOG_EDIT_ERROR };
  }
};
