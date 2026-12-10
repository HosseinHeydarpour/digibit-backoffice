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

  return `${root}${pathname}?${params.toString()}`;
}
