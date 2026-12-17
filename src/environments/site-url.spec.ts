import { resolveSiteUrl } from './site-url';

describe('resolveSiteUrl', () => {
  it('maps the production admin host to the production storefront', () => {
    expect(resolveSiteUrl('admin.digibitshop.ir', 'https:')).toBe('https://digibitshop.ir');
  });

  it('maps the staging admin host to the staging storefront', () => {
    expect(resolveSiteUrl('admin-staging.digibitshop.ir', 'https:')).toBe(
      'https://staging.digibitshop.ir',
    );
  });

  it('falls back to production for local or unknown hosts', () => {
    expect(resolveSiteUrl('localhost', 'http:')).toBe('https://digibitshop.ir');
    expect(resolveSiteUrl('admin', 'https:')).toBe('https://digibitshop.ir');
  });
});
