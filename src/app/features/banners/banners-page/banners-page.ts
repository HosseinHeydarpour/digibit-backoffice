import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ButtonDirective } from 'primeng/button';

import { BannerGrid } from '../banner-grid/banner-grid';
import { PreviewRefreshService } from '../preview-refresh';
import { SitePreview } from '../site-preview/site-preview';

import { tabFromParams, type BannersTab } from './tab-state';

/**
 * «چیدمان سایت»: the sections placeholder and the banner grid share one page,
 * with the live site beside them. The active tab lives in `?tab=`, so a link
 * opens the same tab and Back/Forward mirrors the URL. The path stays
 * `/banners` so old links work.
 */
@Component({
  selector: 'app-banners-page',
  imports: [PageHeader, EmptyState, ButtonDirective, BannerGrid, SitePreview],
  templateUrl: './banners-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannersPage {
  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);

  readonly preview = inject(PreviewRefreshService);

  readonly activeTab = signal<BannersTab>('sections');

  readonly previewOpen = signal(false);

  readonly asideClass = computed(() =>
    this.previewOpen()
      ? 'min-w-0 xl:sticky xl:top-4'
      : 'hidden min-w-0 xl:sticky xl:top-4 xl:block',
  );

  readonly grid = viewChild(BannerGrid);

  readonly tabs: { id: BannersTab; label: string; icon: string }[] = [
    { id: 'sections', label: 'سکشن‌ها', icon: 'pi pi-th-large' },
    { id: 'banners', label: 'بنرها', icon: 'pi pi-images' },
  ];

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const tab = tabFromParams(params);

      if (tab !== this.activeTab()) {
        this.activeTab.set(tab);
      }
    });
  }

  selectTab(tab: BannersTab): void {
    if (tab === this.activeTab()) {
      return;
    }

    this.activeTab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  togglePreview(): void {
    this.previewOpen.update((open) => !open);
  }

  openCreate(): void {
    this.grid()?.openCreate();
  }
}
