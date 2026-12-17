/**
 * Resolves the storefront origin for the admin panel.
 *
 * One production build serves both panels: `admin.digibitshop.ir` edits the
 * production storefront and `admin-staging.digibitshop.ir` edits staging. The
 * hostnames mirror each other with an `admin-` prefix, so derive the storefront
 * origin from the panel host and fall back to production for local or unknown
 * hosts (BO-B06).
 */
export function resolveSiteUrl(hostname: string, protocol = 'https:'): string {
  const fallback = 'https://digibitshop.ir';
  const host = hostname.trim().toLowerCase();

  if (!host.startsWith('admin.') && !host.startsWith('admin-')) {
    return fallback;
  }

  const siteHost = host.replace(/^admin[-.]/, '');

  return siteHost.includes('.') ? `${protocol}//${siteHost}` : fallback;
}
