import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { environment } from '@env/environment';
import { MenuManager } from '@shared/components/menu-manager/menu-manager';
import type { MenuTab } from '@shared/components/menu-manager/menu-manager';
import type { FooterTextField, FooterTexts } from '@shared/models/menu.model';
import { MenusDraft } from '@shared/services/menus-draft';
import { ButtonDirective } from 'primeng/button';
import { Drawer } from 'primeng/drawer';
import { Select } from 'primeng/select';
import { Tooltip } from 'primeng/tooltip';

import { BannerDrawer } from '../banner-drawer/banner-drawer';
import { HomeLayoutStore } from '../home-layout.store';
import { HomeSectionList } from '../home-section-list/home-section-list';
import { PreviewRefreshService } from '../preview-refresh';
import { PreviewState } from '../site-preview/preview-state';
import type { PreviewDevice, PreviewPage } from '../site-preview/preview-state';
import { previewUrl } from '../site-preview/preview-url';
import { SitePreview } from '../site-preview/site-preview';

/**
 * «چیدمان سایت» as a full-height editor (BO-UI-03..07).
 *
 * Three regions: a compact topbar, a 340px drafting column, and the live
 * preview. The store and the preview page/device state are provided here, so
 * leaving the route discards the draft and resets the frame. The banner grid is
 * no longer a tab; it lives in a drawer opened from the slider settings.
 */
@Component({
  selector: 'app-banners-page',
  providers: [HomeLayoutStore, MenusDraft, PreviewState],
  imports: [
    FormsModule,
    BannerDrawer,
    ButtonDirective,
    Drawer,
    HomeSectionList,
    MenuManager,
    Select,
    SitePreview,
    Tooltip,
  ],
  templateUrl: './banners-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannersPage {
  readonly store = inject(HomeLayoutStore);
  readonly menus = inject(MenusDraft);
  readonly preview = inject(PreviewState);

  private readonly refresh = inject(PreviewRefreshService);
  private readonly permissions = inject(PERMISSIONS);
  private readonly confirm = inject(ConfirmService);

  readonly sectionsOpen = signal(false);
  readonly slidesOpen = signal(false);
  readonly menuOpen = signal(false);
  readonly menuTab = signal<MenuTab>('header');

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly fullscreen = this.preview.fullscreen;

  readonly dirty = computed(() => this.store.dirty() || this.menus.dirty());

  readonly saving = computed(() => this.store.saving() || this.menus.saving());

  readonly canSave = computed(() => this.store.canSave() || this.menus.canSave());

  readonly saveError = computed(() => this.store.saveError() ?? this.menus.saveError());

  readonly footerTexts = computed<FooterTexts | null>(() =>
    this.menus.ready() ? this.menus.layout().footer.texts : null,
  );

  readonly shellClass = computed(() =>
    this.fullscreen()
      ? 'fixed inset-0 z-50 flex min-h-0 flex-col bg-light dark:bg-background-dark'
      : 'flex h-full min-h-0 flex-col bg-light dark:bg-background-dark',
  );

  readonly newTabHref = computed(() =>
    previewUrl(environment.SITE_URL, this.preview.page(), this.refresh.version()),
  );

  readonly pageOptions: { label: string; value: PreviewPage }[] = [
    { label: 'صفحه اصلی', value: '/' },
    { label: 'محصولات', value: '/products' },
    { label: 'وبلاگ', value: '/blog' },
  ];

  readonly deviceOptions: { label: string; value: PreviewDevice }[] = [
    { label: 'دسکتاپ', value: 'desktop' },
    { label: 'تبلت', value: 'tablet' },
    { label: 'موبایل', value: 'mobile' },
  ];

  constructor() {
    this.store.load();
    this.menus.load();

    // Full-screen is a mode, not a page: the body must not scroll behind it,
    // and the previous value returns when the mode ends or the page is left.
    effect((onCleanup) => {
      if (!this.fullscreen()) {
        return;
      }

      const previous = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      onCleanup(() => {
        document.body.style.overflow = previous;
      });
    });
  }

  /** The route's `unsavedChangesGuard` asks this. */
  hasUnsavedChanges(): boolean {
    return this.store.hasUnsavedChanges() || this.menus.dirty();
  }

  /** Closing or refreshing the tab with an unsaved layout asks first. */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.fullscreen()) {
      this.preview.exitFullscreen();
    }
  }

  setPage(page: PreviewPage): void {
    this.preview.setPage(page);
  }

  setDevice(device: PreviewDevice): void {
    this.preview.setDevice(device);
  }

  reloadPreview(): void {
    this.refresh.refresh();
  }

  toggleFullscreen(): void {
    this.preview.toggleFullscreen();
  }

  save(): void {
    if (!this.canManage()) {
      return;
    }

    if (this.store.canSave()) {
      this.store.save();
    }

    if (this.menus.canSave()) {
      this.menus.save(() => this.refresh.refresh());
    }
  }

  async resetLayout(): Promise<void> {
    if (!this.canManage() || this.store.saving() || this.store.resetting()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: 'چیدمان به حالت پیش‌فرض برمی‌گردد و کاروسل‌های سفارشی حذف می‌شوند. مطمئنی؟',
      header: 'بازگردانی چیدمان پیش‌فرض',
      acceptLabel: 'بازگردانی',
      danger: true,
    });

    if (confirmed) {
      this.store.reset();
    }
  }

  openSlides(): void {
    this.slidesOpen.set(true);
  }

  openMenus(tab: MenuTab = 'header'): void {
    this.menuTab.set(tab);
    this.menuOpen.set(true);
  }

  openMenusFor(region: 'header' | 'footer'): void {
    this.openMenus(region);
  }

  onFooterText(change: { field: FooterTextField; value: string }): void {
    if (!this.canManage() || !this.menus.ready()) {
      return;
    }

    this.menus.applyFooterText(change.field, change.value);
  }

  onMenusSaved(): void {
    this.menuOpen.set(false);
    this.refresh.refresh();
  }

  async onMenuDrawerVisibility(visible: boolean): Promise<void> {
    if (visible) {
      this.menuOpen.set(true);
      return;
    }

    if (this.menus.dirty()) {
      const confirmed = await this.confirm.confirm({
        message: 'تغییرات ذخیره‌نشدهٔ منوها از بین می‌رود. ببندی؟',
        header: 'بستن مدیریت منوها',
        acceptLabel: 'بستن',
        rejectLabel: 'انصراف',
        danger: true,
      });

      if (!confirmed) {
        return;
      }

      this.menus.discard();
      this.refresh.refresh();
    }

    this.menuOpen.set(false);
  }
}
