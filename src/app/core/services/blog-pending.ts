import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '@core/services/api';
import { map } from 'rxjs';

/**
 * The pending-comment badge for the sidebar.
 *
 * Lives in `core/` because the SIDEBAR renders it; the blog module refreshes it
 * after every moderation decision, and the poll keeps a second admin's tab
 * honest without a websocket.
 */
@Injectable({ providedIn: 'root' })
export class BlogPending {
  private readonly api = inject(ApiService);

  readonly count = signal(0);

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.api
      .get<{ count: number }>('/admin/blog/comments/pending-count')
      .pipe(map((answer) => answer.count ?? 0))
      .subscribe({
        next: (count) => this.count.set(count),
        error: () => undefined,
      });
  }
}
