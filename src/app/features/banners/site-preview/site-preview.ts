import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { environment } from '@env/environment';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';

import { previewUrl } from './preview-url';

export type PreviewPage = '/' | '/products' | '/blog';
export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

/**
 * The storefront inside an iframe, with a page picker, a device width and a
 * cache-busting refresh. The backend only allows framing from the origin in
 * `BackofficeOrigin`; the hint below the frame points there when it stays empty.
 */
@Component({
  selector: 'app-site-preview',
  imports: [FormsModule, Select, ButtonDirective, Skeleton],
  templateUrl: './site-preview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SitePreview implements OnDestroy {
  readonly refreshKey = input(0);

  readonly baseUrl = input(environment.SITE_URL);

  readonly page = signal<PreviewPage>('/');

  readonly device = signal<PreviewDevice>('desktop');

  readonly loading = signal(true);

  readonly timedOut = signal(false);

  private readonly localRefresh = signal(0);

  private readonly sanitizer = inject(DomSanitizer);

  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly src = computed(() =>
    previewUrl(this.baseUrl(), this.page(), this.refreshKey() + this.localRefresh()),
  );

  readonly iframeSrc = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.src()));

  readonly frameClass = computed(
    () =>
      'relative mx-auto max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-md dark:border-gray-700 dark:bg-gray-800 ' +
      this.widthClass(),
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
    effect(() => {
      this.src();
      this.loading.set(true);
      this.timedOut.set(false);
      this.startTimer();
    });
  }

  onPageChange(page: PreviewPage): void {
    this.page.set(page);
  }

  onDeviceChange(device: PreviewDevice): void {
    this.device.set(device);
  }

  reload(): void {
    this.localRefresh.update((value) => value + 1);
  }

  onLoad(): void {
    this.loading.set(false);
    this.timedOut.set(false);
    this.clearTimer();
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  private widthClass(): string {
    return this.device() === 'mobile'
      ? 'w-[390px]'
      : this.device() === 'tablet'
        ? 'w-[768px]'
        : 'w-full';
  }

  private startTimer(): void {
    this.clearTimer();
    this.timer = setTimeout(() => {
      if (this.loading()) {
        this.loading.set(false);
        this.timedOut.set(true);
      }
    }, 8000);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
