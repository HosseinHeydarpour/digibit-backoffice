import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { ApiService } from '@core/services/api';
import { AuthService } from '@core/services/auth';
import { NOTIFICATION_SOUND } from '@core/services/notification-sound.token';
import { environment } from '@env/environment';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { ChatMessage, ChatPresenceState } from '@shared/models/chat.model';

const HEARTBEAT_MS = 60_000;

function hubUrl(): string {
  const base = environment.API_BASE_URL.replace(/\/$/, '');
  return `${base}/hubs/admin`;
}

function isUnauthorized(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const status = (error as { statusCode?: number }).statusCode;
  const message = (error as { message?: string }).message ?? '';
  return status === 401 || message.includes('401');
}

/**
 * Admin realtime connection: chat messages, unread badge, sound and presence.
 * Lives in core because the sidebar badge and the chat pages share one connection.
 */
@Injectable({ providedIn: 'root' })
export class ChatRealtime {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly sound = inject(NOTIFICATION_SOUND);
  private readonly destroyRef = inject(DestroyRef);

  private connection: HubConnection | null = null;
  private connecting = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly seenMessages = new Set<string>();

  readonly unread = signal(0);
  readonly selfOnline = signal(false);
  readonly storefrontOnline = signal(false);
  readonly presencePending = signal(false);
  readonly conversationsVersion = signal(0);
  readonly lastMessage = signal<ChatMessage | null>(null);

  constructor() {
    effect(() => {
      const authenticated = this.auth.isAuthenticated();
      const permissions = this.auth.permissions();
      const canChat =
        permissions.includes('chat.view') ||
        permissions.includes('chat.manage') ||
        permissions.includes('*');

      if (authenticated && canChat) {
        void this.connect();
      } else {
        void this.disconnect();
      }
    });

    this.destroyRef.onDestroy(() => {
      void this.disconnect();
    });
  }

  setPresence(isOnline: boolean): void {
    if (this.presencePending()) {
      return;
    }

    this.presencePending.set(true);
    this.api.put<ChatPresenceState>('/chat/presence', { isOnline }).subscribe({
      next: (state) => {
        this.selfOnline.set(state.isOnline);
        this.storefrontOnline.set(state.storefrontOnline);
        this.presencePending.set(false);
      },
      error: () => {
        this.presencePending.set(false);
      },
    });
  }

  refreshUnread(): void {
    this.api.get<{ count: number }>('/chat/unread-count').subscribe({
      next: (answer) => this.unread.set(answer.count ?? 0),
      error: () => undefined,
    });
  }

  refreshPresence(): void {
    this.api.get<ChatPresenceState>('/chat/presence').subscribe({
      next: (state) => {
        this.selfOnline.set(state.isOnline);
        this.storefrontOnline.set(state.storefrontOnline);
      },
      error: () => undefined,
    });
  }

  bumpConversations(): void {
    this.conversationsVersion.update((value) => value + 1);
  }

  private async connect(): Promise<void> {
    if (this.connection || this.connecting) {
      return;
    }

    this.connecting = true;

    try {
      const connection = new HubConnectionBuilder()
        .withUrl(hubUrl(), {
          withCredentials: true,
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        })
        .withAutomaticReconnect([0, 1000, 3000, 6000, 10000])
        .configureLogging(LogLevel.None)
        .build();

      connection.on('message.created', (message: ChatMessage) => {
        if (!message || !message.id) {
          return;
        }

        if (message.sender === 'customer' && !this.seenMessages.has(message.id)) {
          this.seenMessages.add(message.id);
          if (this.seenMessages.size > 200) {
            this.seenMessages.clear();
            this.seenMessages.add(message.id);
          }
          this.sound();
        }

        this.lastMessage.set(message);
        this.conversationsVersion.update((value) => value + 1);
      });

      connection.on('conversation.updated', () => {
        this.conversationsVersion.update((value) => value + 1);
      });

      connection.on('conversations.deleted', () => {
        this.bumpConversations();
        this.refreshUnread();
      });

      connection.on('unread.changed', (payload: { count?: number }) => {
        if (payload && typeof payload.count === 'number') {
          this.unread.set(payload.count);
        }
      });

      connection.on('presence.changed', (payload: { isOnline?: boolean }) => {
        if (payload && typeof payload.isOnline === 'boolean') {
          this.storefrontOnline.set(payload.isOnline);
        }
      });

      connection.onreconnected(() => {
        this.refreshUnread();
        this.refreshPresence();
        this.bumpConversations();
      });

      connection.onclose(() => {
        if (this.connection === connection) {
          this.connection = null;
          this.scheduleRestart(8000);
        }
      });

      this.connection = connection;
      await connection.start();
      this.refreshUnread();
      this.refreshPresence();
      this.startHeartbeat();
    } catch (error) {
      this.connection = null;

      if (isUnauthorized(error)) {
        this.auth.refresh().subscribe({
          next: () => this.scheduleRestart(500),
          error: () => undefined,
        });
      } else {
        this.scheduleRestart(8000);
      }
    } finally {
      this.connecting = false;
    }
  }

  private scheduleRestart(delayMs: number): void {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
    }

    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      if (this.auth.isAuthenticated()) {
        void this.connect();
      }
    }, delayMs);
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) {
      return;
    }

    this.heartbeatTimer = setInterval(() => {
      if (!this.selfOnline()) {
        return;
      }

      this.api.post<ChatPresenceState>('/chat/presence/heartbeat', {}).subscribe({
        next: (state) => this.storefrontOnline.set(state.storefrontOnline),
        error: () => undefined,
      });
    }, HEARTBEAT_MS);
  }

  private async disconnect(): Promise<void> {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    const connection = this.connection;
    this.connection = null;
    this.unread.set(0);
    this.selfOnline.set(false);
    this.storefrontOnline.set(false);

    if (connection && connection.state !== HubConnectionState.Disconnected) {
      try {
        await connection.stop();
      } catch {
        // A dead connection has nothing left to stop.
      }
    }
  }
}
