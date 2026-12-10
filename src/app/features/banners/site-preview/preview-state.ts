import { Injectable, signal } from '@angular/core';

export type PreviewPage = '/' | '/products' | '/blog';

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

/**
 * The page and device the preview is showing (BO-UI-04).
 *
 * Provided on the editor page, so the topbar and the iframe read one object and
 * the state dies with the page. `fullscreen` is the editor mode, not a third
 * copy of the page state.
 */
@Injectable()
export class PreviewState {
  readonly page = signal<PreviewPage>('/');

  readonly device = signal<PreviewDevice>('desktop');

  readonly fullscreen = signal(false);

  setPage(page: PreviewPage): void {
    this.page.set(page);
  }

  setDevice(device: PreviewDevice): void {
    this.device.set(device);
  }

  toggleFullscreen(): void {
    this.fullscreen.update((value) => !value);
  }

  exitFullscreen(): void {
    this.fullscreen.set(false);
  }
}
