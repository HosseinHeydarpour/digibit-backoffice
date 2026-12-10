import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ButtonDirective } from 'primeng/button';

import { BannerGrid } from '../banner-grid/banner-grid';
import { HomeSectionList } from '../home-section-list/home-section-list';
import { PreviewRefreshService } from '../preview-refresh';
import { SitePreview } from '../site-preview/site-preview';

import { tabFromParams, type BannersTab } from './tab-state';

/**
 * «چیدمان سایت»: the sections editor and the banner grid share one page, with
 * the live site beside them. The active tab lives in `?tab=`, so a link opens
 * the same tab and Back/Forward mirrors the URL. The path stays `/banners` so
 * old links work.
 *
 * Both panels stay mounted and are hidden with `[hidden]`. An `@if` would
 * destroy the sections editor on a tab switch, losing every unsaved drag and
 * toggle; the page's `CanDeactivate` guard is the only thing that may ask about
 * leaving.
 */
@Component({
  selector: 'app-banners-page',
  imports: [PageHeader, ButtonDirective, BannerGrid, HomeSectionList, SitePreview],
  templateUrl: './banners-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannersPage {
  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);

  readonly preview = inject(PreviewRefreshService);

  readonly activeTab = signal<BannersTab>('sections');

  readonly previewOpen = signal(false);

  readonly previewFullscreen = signal(false);

  readonly asideClass = computed(() =>
    this.previewFullscreen()
      ? 'fixed inset-0 z-50 flex min-h-0 flex-col overflow-auto bg-gray-50 p-2 sm:p-4 dark:bg-gray-900'
      : this.previewOpen()
        ? 'min-w-0 xl:sticky xl:top-4'
        : 'hidden min-w-0 xl:sticky xl:top-4 xl:block',
  );

  readonly grid = viewChild(BannerGrid);

  readonly sections = viewChild(HomeSectionList);

  /** The editor's draft handed to the frame; it changes on every drag and toggle. */
  readonly editorRows = computed(() => this.sections()?.sections() ?? []);

  readonly editorSelection = computed(() => this.sections()?.selectedId() ?? null);

  readonly editorEditable = computed(() => this.sections()?.canManage() ?? false);

  /** A dot on the sections tab while a drag or toggle is unsaved. */
  readonly sectionsDirty = computed(() => this.sections()?.dirty() ?? false);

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

    // Full-screen is a mode, not a page: the body must not scroll behind it,
    // and the previous value returns when the mode ends or the page is left.
    effect((onCleanup) => {
      if (!this.previewFullscreen()) {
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
    return this.sections()?.hasUnsavedChanges() ?? false;
  }

  /** Closing or refreshing the tab with an unsaved layout asks first. */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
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

  togglePreviewFullscreen(): void {
    this.previewFullscreen.update((fullscreen) => !fullscreen);
  }

  /** Escape leaves the full-screen preview; nothing else in the page owns it. */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.previewFullscreen()) {
      this.previewFullscreen.set(false);
    }
  }

  openCreate(): void {
    this.grid()?.openCreate();
  }
}
