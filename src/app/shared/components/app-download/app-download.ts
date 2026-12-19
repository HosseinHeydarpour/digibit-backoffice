import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';

/** Same-origin manifest written by `DevOps/scripts/publish-android-apk.py`. */
export const APP_DOWNLOAD_MANIFEST_URL = '/downloads/android/latest.json';

/** Stable URL that always serves the newest published APK on this panel host. */
export const APP_DOWNLOAD_FALLBACK_URL = '/downloads/android/digibit-android-latest.apk';

export type AppDownloadVariant = 'full' | 'compact';

/**
 * Download link for the Android support app.
 *
 * The anchor always points at the stable latest-APK URL, so replacing the file on
 * the server updates every panel without a rebuild. A best-effort manifest fetch
 * adds the published version next to the label once it is available. Shown in two
 * shapes: `full` on the login card and `compact` as an icon in the topbar.
 */
@Component({
  selector: 'app-app-download',
  imports: [PersianDigitsPipe],
  templateUrl: './app-download.html',
  styleUrl: './app-download.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppDownload {
  readonly variant = input<AppDownloadVariant>('full');

  protected readonly href = signal(APP_DOWNLOAD_FALLBACK_URL);

  protected readonly versionName = signal<string | null>(null);

  protected readonly isCompact = computed(() => this.variant() === 'compact');

  protected readonly accessibleLabel = computed(() => {
    const version = this.versionName();
    return version ? `دانلود اپلیکیشن اندروید نسخه ${version}` : 'دانلود اپلیکیشن اندروید';
  });

  constructor() {
    this.loadManifest();
  }

  private loadManifest(): void {
    if (typeof fetch !== 'function') {
      return;
    }

    void fetch(APP_DOWNLOAD_MANIFEST_URL, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((manifest: unknown) => this.applyManifest(manifest))
      .catch(() => undefined);
  }

  private applyManifest(manifest: unknown): void {
    if (!manifest || typeof manifest !== 'object') {
      return;
    }

    const record = manifest as Record<string, unknown>;
    const url = record['url'];
    if (typeof url === 'string' && url.startsWith('/downloads/android/')) {
      this.href.set(url);
    }

    const version = record['versionName'];
    if (typeof version === 'string' && version.trim().length > 0 && version.length <= 40) {
      this.versionName.set(version.trim());
    }
  }
}
