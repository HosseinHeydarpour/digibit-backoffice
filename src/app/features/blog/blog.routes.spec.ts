import { BLOG_ROUTES } from './blog.routes';

describe('BLOG_ROUTES (BO-L09..L13)', () => {
  it('declares every page under its permission', () => {
    const permissions = BLOG_ROUTES.map((route) => route.data?.['permission']);

    expect(BLOG_ROUTES.map((route) => route.path)).toEqual([
      '',
      'categories',
      'comments',
      'new',
      ':id/edit',
    ]);
    expect(permissions).toEqual([
      'blog.view',
      'blog.view',
      'blog.view',
      'blog.manage',
      'blog.manage',
    ]);
  });

  it('protects the form with the unsaved-changes guard', () => {
    const form = BLOG_ROUTES.filter((route) => route.canDeactivate !== undefined);

    expect(form).toHaveLength(2);
    expect(BLOG_ROUTES.find((route) => route.path === ':id/edit')?.resolve?.['edit']).toBeTypeOf(
      'function',
    );
  });
});
