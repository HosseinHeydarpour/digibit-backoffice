import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ButtonDirective } from 'primeng/button';

import { BannerGrid } from '../banner-grid/banner-grid';
import { SitePreview } from '../site-preview/site-preview';

export type BannersTab = 'sections' | 'banners';

/**
 * «چیدمان سایت»: the sections placeholder and the banner grid share one page,
 * with the live site beside them. The URL stays `/banners` so old links work.
 */
@Component({
  selector: 'app-banners-page',
  imports: [PageHeader, EmptyState, ButtonDirective, BannerGrid, SitePreview],
  templateUrl: './banners-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannersPage {
  readonly activeTab = signal<BannersTab>('sections');

  readonly grid = viewChild(BannerGrid);

  readonly tabs: { id: BannersTab; label: string; icon: string }[] = [
    { id: 'sections', label: 'سکشن‌ها', icon: 'pi pi-th-large' },
    { id: 'banners', label: 'بنرها', icon: 'pi pi-images' },
  ];

  selectTab(tab: BannersTab): void {
    this.activeTab.set(tab);
  }

  openCreate(): void {
    this.grid()?.openCreate();
  }
}
