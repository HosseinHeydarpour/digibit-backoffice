// src/app/features/banners/preview-bridge/preview-bridge.ts
//
// The typed postMessage link between the panel and the storefront preview
// (BO-ED-01). The preview runs on another origin, so the panel can never read
// its DOM; everything travels as messages, and both sides check the origin.
//
// WHAT THIS SERVICE OWNS
// ----------------------
// - The iframe's window and the ONE origin it is allowed to talk to.
// - The inbound stream (`incoming`) after validation. A message from another
//   origin or another window is dropped before any component sees it.
// - The outbound `send()`, always with an explicit `targetOrigin` — never `*`,
//   or a redirect inside the frame could receive the layout.
//
// It holds no state of its own. The layout and the selection stay in the
// components; this is only the wire.

import { Injectable, OnDestroy, signal } from '@angular/core';
import type { FooterTextField, FooterTexts } from '@shared/models/menu.model';
import { isFooterTextField } from '@shared/utils/menu-layout';

import type { HomeSectionType } from '../models/home-section.model';

/** The slice of a section the preview needs to draw its outline and title. */
export interface PreviewSection {
  readonly id: string;
  readonly type: HomeSectionType;
  readonly title: string | null;
  readonly subtitle: string | null;
  readonly isVisible: boolean;
}

/** Panel → preview. */
export type PanelMessage =
  | { readonly type: 'ready' }
  | {
      readonly type: 'layout';
      readonly sections: readonly PreviewSection[];
      readonly selectedId: string | null;
      readonly editable: boolean;
      readonly footerTexts?: FooterTexts;
    }
  | { readonly type: 'select'; readonly id: string }
  | { readonly type: 'title'; readonly id: string; readonly title: string }
  | { readonly type: 'subtitle'; readonly id: string; readonly subtitle: string };

/** Preview → panel. */
export type PreviewMessage =
  | { readonly type: 'ready' }
  | { readonly type: 'select'; readonly id: string }
  | { readonly type: 'reorder'; readonly ids: readonly string[] }
  | { readonly type: 'title'; readonly id: string; readonly title: string }
  | { readonly type: 'subtitle'; readonly id: string; readonly subtitle: string }
  | { readonly type: 'footerText'; readonly field: FooterTextField; readonly value: string }
  | { readonly type: 'navigate-blocked'; readonly url: string }
  | { readonly type: 'selectMenu'; readonly region: 'header' | 'footer' };

/** The origin of an absolute URL, or `null` when it cannot be parsed. */
export function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * A structural check for an inbound message. `postMessage` accepts anything, so
 * a string, a number or another site's payload must not reach the editor as if
 * it were a layout event.
 */
export function isPreviewMessage(value: unknown): value is PreviewMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const message = value as Record<string, unknown>;

  switch (message['type']) {
    case 'ready':
      return true;
    case 'select':
      return typeof message['id'] === 'string';
    case 'reorder':
      return Array.isArray(message['ids']) && message['ids'].every((id) => typeof id === 'string');
    case 'title':
      return typeof message['id'] === 'string' && typeof message['title'] === 'string';
    case 'subtitle':
      return typeof message['id'] === 'string' && typeof message['subtitle'] === 'string';
    case 'footerText':
      return isFooterTextField(message['field']) && typeof message['value'] === 'string';
    case 'navigate-blocked':
      return typeof message['url'] === 'string';
    case 'selectMenu':
      return message['region'] === 'header' || message['region'] === 'footer';
    default:
      return false;
  }
}

@Injectable({ providedIn: 'root' })
export class PreviewBridgeService implements OnDestroy {
  /** True once the storefront's bridge has sent its `ready`. */
  readonly connected = signal(false);

  /** The last validated message from the frame; the panel clears it when read. */
  readonly incoming = signal<PreviewMessage | null>(null);

  private target: Window | null = null;

  private targetOrigin: string | null = null;

  private listening = false;

  private readonly listener = (event: MessageEvent): void => {
    if (this.target === null || event.source !== this.target) {
      return;
    }

    if (this.targetOrigin === null || event.origin !== this.targetOrigin) {
      return;
    }

    if (!isPreviewMessage(event.data)) {
      return;
    }

    if (event.data.type === 'ready') {
      this.connected.set(true);
    }

    this.incoming.set(event.data);
  };

  /**
   * Point the bridge at the frame's window. Reconnecting resets `connected` and
   * drops the previous frame's queued message, because a reload creates a new
   * window and the old handshake no longer describes it.
   */
  connect(target: Window | null, siteUrl: string): void {
    this.target = target;
    this.targetOrigin = originOf(siteUrl);
    this.connected.set(false);
    this.incoming.set(null);

    if (!this.listening) {
      window.addEventListener('message', this.listener);
      this.listening = true;
    }
  }

  /** Post to the frame. A missing target or an unparsable origin sends nothing. */
  send(message: PanelMessage): void {
    if (this.target === null || this.targetOrigin === null) {
      return;
    }

    this.target.postMessage(message, this.targetOrigin);
  }

  disconnect(): void {
    this.target = null;
    this.targetOrigin = null;
    this.connected.set(false);
    this.incoming.set(null);

    if (this.listening) {
      window.removeEventListener('message', this.listener);
      this.listening = false;
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
