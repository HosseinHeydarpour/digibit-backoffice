/**
 * Builds the iframe URL for the site preview: one slash between the base and
 * the page, the page's own query preserved, and a cache-buster that changes
 * when the editor saves.
 */
export function previewUrl(base: string, path: string, version: number): string {
  const root = base.replace(/\/+$/, '');
  const trimmed = path.trim();
  const normalized = trimmed === '' || trimmed === '/' ? '/' : `/${trimmed.replace(/^\/+/, '')}`;
  const [pathname, query = ''] = normalized.split('?');
  const params = new URLSearchParams(query);
  params.set('v', String(version));

  // The storefront injects the editor bridge only on the home page with this
  // flag (BE-ED-01). Without it the frame loads read-only and never says hello.
  if (pathname === '/') {
    params.set('preview', '1');
  }

  return `${root}${pathname}?${params.toString()}`;
}
