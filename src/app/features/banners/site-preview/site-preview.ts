import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { environment } from '@env/environment';
import type { FooterTexts } from '@shared/models/menu.model';
import { Skeleton } from 'primeng/skeleton';

import { PreviewBridgeService, type PreviewSection } from '../preview-bridge/preview-bridge';
import { PreviewRefreshService } from '../preview-refresh';

import { PreviewState } from './preview-state';
import { previewUrl } from './preview-url';

/**
 * The storefront inside an iframe.
 *
 * The page/device controls live in the editor topbar (BO-UI-05); this component
 * reads the shared `PreviewState` and only draws the frame, the skeleton and the
 * two hints. The bridge stays here because the frame's window is the one thing
 * this component owns.
 */
@Component({
  selector: 'app-site-preview',
  imports: [Skeleton],
  templateUrl: './site-preview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SitePreview implements OnDestroy {
  /** Overridable in stories; real pages use the environment value. */
  readonly baseUrl = input(environment.SITE_URL);

  readonly sections = input<readonly PreviewSection[]>([]);

  readonly selectedId = input<string | null>(null);

  readonly editable = input(false);

  readonly footerTexts = input<FooterTexts | null>(null);

  readonly state = inject(PreviewState);

  readonly loading = signal(true);

  readonly timedOut = signal(false);

  readonly bridgeTimedOut = signal(false);

  private readonly preview = inject(PreviewRefreshService);

  private readonly sanitizer = inject(DomSanitizer);

  private readonly bridge = inject(PreviewBridgeService);

  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('previewFrame');

  private timer: ReturnType<typeof setTimeout> | null = null;

  private bridgeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly src = computed(() =>
    previewUrl(this.baseUrl(), this.state.page(), this.preview.version()),
  );

  readonly iframeSrc = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.src()));

  readonly frameClass = computed(
    () =>
      'relative mx-auto min-h-0 w-full flex-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800 ' +
      this.widthClass(),
  );

  constructor() {
    effect(() => {
      this.src();
      this.loading.set(true);
      this.timedOut.set(false);
      this.bridgeTimedOut.set(false);
      this.startTimer();
    });

    // The layout message is re-sent after every draft change, but only to a
    // frame that said hello.
    effect(() => {
      const sections = this.sections();
      const selectedId = this.selectedId();
      const editable = this.editable();
      const footerTexts = this.footerTexts();

      if (!this.bridge.connected()) {
        return;
      }

      this.bridge.send({
        type: 'layout',
        sections,
        selectedId,
        editable,
        ...(footerTexts === null ? {} : { footerTexts }),
      });
    });

    effect(() => {
      const selectedId = this.selectedId();

      if (this.state.page() !== '/' || !this.bridge.connected() || selectedId === null) {
        return;
      }

      this.bridge.send({ type: 'select', id: selectedId });
    });

    effect(() => {
      const message = this.bridge.incoming();

      if (message?.type === 'ready') {
        this.bridgeTimedOut.set(false);
        this.clearBridgeTimer();
      }
    });
  }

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
    return this.state.device() === 'mobile'
      ? 'w-[390px] max-w-full'
      : this.state.device() === 'tablet'
        ? 'w-[768px] max-w-full'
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
