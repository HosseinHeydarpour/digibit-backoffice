import type { ParamMap } from '@angular/router';

export type BannersTab = 'sections' | 'banners';

/**
 * Reads the tab from `?tab=`. Anything other than `banners` is the sections
 * tab, so an old or mistyped link never opens a blank page.
 */
export function tabFromParams(params: Pick<ParamMap, 'get'>): BannersTab {
  return params.get('tab') === 'banners' ? 'banners' : 'sections';
}
