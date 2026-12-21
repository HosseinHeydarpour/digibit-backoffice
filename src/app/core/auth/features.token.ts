import { InjectionToken, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';

/**
 * Server-enabled features for the current environment, as a signal so the
 * sidebar recomputes once `/auth/me` answers.
 *
 * Fails closed: the default is empty, so a feature-only menu item such as
 * «آمار بازدید» stays hidden when staging leaves analytics reporting disabled.
 * `AuthService` is the only writer.
 */
export const FEATURES = new InjectionToken<WritableSignal<readonly string[]>>('FEATURES', {
  providedIn: 'root',
  factory: () => signal<readonly string[]>([]),
});
