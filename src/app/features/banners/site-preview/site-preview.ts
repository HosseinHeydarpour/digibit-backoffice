import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { environment } from '@env/environment';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';

import { PreviewBridgeService, type PreviewSection } from '../preview-bridge/preview-bridge';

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

  /** The editor's ordered sections; the frame draws their outlines from these. */
  readonly sections = input<readonly PreviewSection[]>([]);

  readonly selectedId = input<string | null>(null);

  readonly editable = input(false);

  /** True when the panel is asking the preview to fill the viewport (BO-FS-01). */
  readonly fullscreen = input(false);

  readonly fullscreenToggle = output<void>();

  readonly page = signal<PreviewPage>('/');

  readonly device = signal<PreviewDevice>('desktop');

  readonly loading = signal(true);

  readonly timedOut = signal(false);

  /** True when the frame loaded but its bridge never said hello. */
  readonly bridgeTimedOut = signal(false);

  private readonly localRefresh = signal(0);

  private readonly sanitizer = inject(DomSanitizer);

  private readonly bridge = inject(PreviewBridgeService);

  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('previewFrame');

  private timer: ReturnType<typeof setTimeout> | null = null;

  private bridgeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly src = computed(() =>
    previewUrl(this.baseUrl(), this.page(), this.refreshKey() + this.localRefresh()),
  );

  readonly iframeSrc = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.src()));

  readonly frameClass = computed(
    () =>
      'relative mx-auto max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-md dark:border-gray-700 dark:bg-gray-800 ' +
      (this.fullscreen() ? 'min-h-0 w-full flex-1' : this.widthClass()),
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
      this.bridgeTimedOut.set(false);
      this.startTimer();
    });

    // The one writer of the layout message: any change to the list, the
    // selection or the grant re-sends it, but only to a frame that said hello.
    effect(() => {
      const sections = this.sections();
      const selectedId = this.selectedId();
      const editable = this.editable();

      if (this.page() !== '/' || !this.bridge.connected()) {
        return;
      }

      this.bridge.send({ type: 'layout', sections, selectedId, editable });
    });

    // The row click in the panel is a scroll/highlight request inside the frame.
    effect(() => {
      const selectedId = this.selectedId();

      if (this.page() !== '/' || !this.bridge.connected() || selectedId === null) {
        return;
      }

      this.bridge.send({ type: 'select', id: selectedId });
    });

    // A ready handshake also cancels the "interactive preview unavailable" hint.
    effect(() => {
      const message = this.bridge.incoming();

      if (message?.type === 'ready') {
        this.bridgeTimedOut.set(false);
        this.clearBridgeTimer();
      }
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

  /**
   * The iframe is a new window after every load, so the bridge is re-pointed
   * here and the panel says hello first. The frame answers `ready`; only then
   * does the layout effect above start sending. When it never answers, the
   * panel keeps working and the hint below the frame says why.
   */
  onLoad(): void {
    this.loading.set(false);
    this.timedOut.set(false);

    const frame = this.frame()?.nativeElement;

    this.bridge.connect(frame?.contentWindow ?? null, this.baseUrl());
    this.bridge.send({ type: 'ready' });
    this.startBridgeTimer();
  }

  ngOnDestroy(): void {
    this.clearTimer();
    this.clearBridgeTimer();
    this.bridge.disconnect();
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

  private startBridgeTimer(): void {
    this.clearBridgeTimer();
    this.bridgeTimer = setTimeout(() => {
      if (!this.bridge.connected()) {
        this.bridgeTimedOut.set(true);
      }
    }, 4000);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private clearBridgeTimer(): void {
    if (this.bridgeTimer !== null) {
      clearTimeout(this.bridgeTimer);
      this.bridgeTimer = null;
    }
  }
}
