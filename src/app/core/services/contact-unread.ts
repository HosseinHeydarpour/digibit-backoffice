import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '@core/services/api';
import { NOTIFICATION_SOUND } from '@core/services/notification-sound.token';
import { interval, map } from 'rxjs';

const POLL_MS = 10_000;

/**
 * The unread-message badge for the contacts menu.
 *
 * A contact-form submission is written by the public site; the owner only finds
 * out when this poll sees `/contact-messages/unread-count` change. It polls
 * faster than the blog badge because a customer waiting for an answer is the
 * point, and it keeps polling in a hidden tab so the chime can still fire.
 */
@Injectable({ providedIn: 'root' })
export class ContactUnread {
  private readonly api = inject(ApiService);

  private readonly sound = inject(NOTIFICATION_SOUND);

  private readonly destroyRef = inject(DestroyRef);

  private lastCount: number | null = null;

  readonly count = signal(0);

  constructor() {
    this.refresh();

    interval(POLL_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refresh());

    const onVisible = (): void => {
      if (!document.hidden) {
        this.refresh();
      }
    };

    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => document.removeEventListener('visibilitychange', onVisible));
  }

  /** Re-read the count after opening, toggling or deleting a message. */
  refresh(): void {
    this.api
      .get<{ count: number }>('/contact-messages/unread-count')
      .pipe(
        map((answer) => answer.count),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (count) => {
          if (this.lastCount !== null && count > this.lastCount) {
            this.sound();
          }

          this.lastCount = count;
          this.count.set(count);
        },
        // A badge is decoration; a failed poll must not toast or break the shell.
        error: () => undefined,
      });
  }
}
