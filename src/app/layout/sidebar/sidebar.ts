import { Component, computed, inject, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { FEATURES } from '@core/auth/features.token';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { BlogPending } from '@core/services/blog-pending';
import { ChatRealtime } from '@core/services/chat-realtime';
import { ContactUnread } from '@core/services/contact-unread';
import { TicketUnread } from '@core/services/ticket-unread';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';

import { MENU } from './menu';
import { filterMenu } from './menu-filter';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, PersianDigitsPipe],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  private readonly permissions = inject(PERMISSIONS);

  private readonly features = inject(FEATURES);

  /** One shared poller; the desktop sidebar and the mobile drawer render it twice. */
  protected readonly unread = inject(TicketUnread);

  /** Contact-form messages waiting for a first read. */
  protected readonly contactUnread = inject(ContactUnread);

  /** The blog menu badge: comments waiting for moderation. */
  protected readonly blogPending = inject(BlogPending);

  /** Live chat unread conversations, kept current by the admin hub. */
  protected readonly chatRealtime = inject(ChatRealtime);

  /**
   * Recomputed whenever the permission signal changes, which is what makes the
   * menu rebuild after a re-login (BO-B03 test case 4).
   */
  protected readonly menu = computed(() => filterMenu(MENU, this.permissions(), this.features()));

  /**
   * Fired when the user picks a menu item.
   *
   * The sidebar does not navigate itself — `<a routerLink>` already does that —
   * so this only *announces* the click. The mobile drawer listens and closes,
   * because otherwise the panel would stay on top of the page it just opened
   * (BO-B04 tc 5). The desktop sidebar ignores it, since it is never an overlay.
   *
   * Scenarios:
   * - Click «محصولات» inside the mobile drawer: routes to /products and the
   *   drawer slides away. Without this the user sees the new page behind a
   *   panel that refuses to leave.
   * - Click «محصولات» in the persistent desktop sidebar: the output fires but
   *   nothing is bound to it in that context, so the emit is a harmless no-op.
   * - Click the item for the page already open: the route is unchanged but the
   *   drawer still closes, which is the expected "dismiss the menu" behaviour.
   */
  readonly itemActivated = output<void>();
}
