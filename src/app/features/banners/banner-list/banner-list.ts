import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ButtonDirective } from 'primeng/button';

import { BannerGrid } from '../banner-grid/banner-grid';

/**
 * Temporary route shell for `/banners` until BO-L18 adds the tabbed page.
 * It keeps the page header and its create action while the grid moves out.
 */
@Component({
  selector: 'app-banner-list',
  imports: [PageHeader, ButtonDirective, BannerGrid],
  template: `
    <app-page-header
      title="بنر و محتوا"
      description="بنرهای تبلیغاتی فروشگاه، موقعیت و بازهٔ نمایش"
    >
      @if (grid().canManage()) {
        <button page-header-actions pButton type="button" (click)="grid().openCreate()">
          <i class="pi pi-plus text-xs" aria-hidden="true"></i>
          افزودن بنر
        </button>
      }
    </app-page-header>

    <app-banner-grid #bannerGrid />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannerList {
  readonly grid = viewChild.required<BannerGrid>('bannerGrid');
}
