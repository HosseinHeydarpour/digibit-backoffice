import type { Environment } from './environment.model';
import { resolveSiteUrl } from './site-url';

/**
 * Production values.
 *
 * `fileReplacements` in angular.json swaps this file in for `environment.ts`
 * when the production configuration is built, so these are the values that end
 * up inside the shipped bundle.
 */
const adminHost = typeof window === 'undefined' ? '' : window.location.hostname;
const adminProtocol = typeof window === 'undefined' ? 'https:' : window.location.protocol;

export const environment = {
  production: true,
  API_BASE_URL: '/api/v1',
  APP_NAME: 'دیجی‌بیت مارکت — پنل مدیریت',
  // «بازگشت به سایت», blog/product links and the layout preview open the
  // storefront. One production build serves both panels, so derive the host
  // from the panel hostname: admin.digibitshop.ir -> digibitshop.ir and
  // admin-staging.digibitshop.ir -> staging.digibitshop.ir.
  SITE_URL: resolveSiteUrl(adminHost, adminProtocol),
  DEFAULT_PAGE_SIZE: 20,
} satisfies Environment;
