import { Injectable, signal } from '@angular/core';

/**
 * One counter for "the site changed". A banner write calls `refresh()`; the
 * page passes `version()` to the preview, which rebuilds its URL with a new
 * cache-buster.
 */
@Injectable({ providedIn: 'root' })
export class PreviewRefreshService {
  private readonly versionSignal = signal(0);

  readonly version = this.versionSignal.asReadonly();

  refresh(): void {
    this.versionSignal.update((value) => value + 1);
  }
}
