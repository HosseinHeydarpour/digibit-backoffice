import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ChatRealtime } from '@core/services/chat-realtime';
import { ErrorState } from '@shared/components/error-state/error-state';
import type { ChatConversationDetail, ChatMessage } from '@shared/models/chat.model';
import { ButtonDirective } from 'primeng/button';
import { Textarea } from 'primeng/textarea';

import { ChatService } from '../services/chat.service';

import type { ChatThreadResult } from './chat-thread.resolver';

@Component({
  selector: 'app-chat-thread',
  imports: [FormsModule, RouterLink, ErrorState, ButtonDirective, Textarea],
  templateUrl: './chat-thread.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatThread {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly chat = inject(ChatService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });

  readonly realtime = inject(ChatRealtime);
  readonly detailResult = input<ChatThreadResult | null>(null);
  readonly detail = computed<ChatConversationDetail | null>(() => {
    const result = this.detailResult();

    return result && 'detail' in result ? result.detail : null;
  });
  readonly loading = computed(() => this.detailResult() === null);
  readonly error = computed<string | null>(() => {
    const result = this.detailResult();

    return result && 'error' in result ? result.error : null;
  });
  readonly conversationId = computed(() => this.params().get('id'));
  readonly messages = signal<readonly ChatMessage[]>([]);
  readonly loadingOlder = signal(false);
  readonly nextBefore = signal<string | null>(null);
  readonly sending = signal(false);
  readonly sendError = signal<string | null>(null);
  readonly draft = signal('');
  readonly selectedFile = signal<File | null>(null);
  readonly selectedFileName = signal('');

  constructor() {
    effect(() => {
      const info = this.detail();

      if (!info) {
        return;
      }

      untracked(() => {
        this.messages.set(info.messages ?? []);
        this.nextBefore.set(info.nextBefore);
        this.sendError.set(null);
        this.draft.set('');
        this.selectedFile.set(null);
        this.selectedFileName.set('');
        this.markRead();
        this.scrollToBottom();
      });
    });

    effect(() => {
      const message = this.realtime.lastMessage();
      const id = this.conversationId();

      if (message && id && message.conversationId === id) {
        untracked(() => {
          this.appendMessage(message);
          this.markRead();
          this.scrollToBottom();
        });
      }
    });
  }

  retry(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  loadOlder(): void {
    const id = this.conversationId();
    const before = this.nextBefore();

    if (!id || !before || this.loadingOlder()) {
      return;
    }

    const container = document.getElementById('chat-thread-messages');
    const previousHeight = container?.scrollHeight ?? 0;
    const previousTop = container?.scrollTop ?? 0;
    this.loadingOlder.set(true);

    this.chat
      .get(id, before)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (older) => {
          const existing = new Set(this.messages().map((message) => message.id));
          const prepend = (older.messages ?? []).filter((message) => !existing.has(message.id));
          this.messages.update((current) => [...prepend, ...current]);
          this.nextBefore.set(older.nextBefore);
          this.loadingOlder.set(false);

          setTimeout(() => {
            if (container) {
              container.scrollTop = previousTop + (container.scrollHeight - previousHeight);
            }
          }, 0);
        },
        error: () => {
          this.loadingOlder.set(false);
        },
      });
  }

  private appendMessage(message: ChatMessage): void {
    if (this.messages().some((row) => row.id === message.id)) {
      return;
    }

    this.messages.update((current) => [...current, message]);
  }

  markRead(): void {
    const id = this.conversationId();

    if (!id) {
      return;
    }

    this.chat
      .markRead(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.realtime.refreshUnread();
          this.realtime.bumpConversations();
        },
        error: () => undefined,
      });
  }

  scrollToBottom(): void {
    setTimeout(() => {
      const container = document.getElementById('chat-thread-messages');

      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }, 0);
  }

  onDraftChange(value: string): void {
    this.draft.set(value);
    this.sendError.set(null);
  }

  canSend(): boolean {
    return !this.sending() && (this.draft().trim().length > 0 || this.selectedFile() !== null);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.send();
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';

    if (!file) {
      return;
    }

    const extension = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      : '';
    const images = ['.png', '.jpg', '.jpeg', '.webp'];
    const documents = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.zip'];
    const isImage = images.includes(extension);

    if (!isImage && !documents.includes(extension)) {
      this.sendError.set('این نوع فایل مجاز نیست.');
      return;
    }

    if (isImage && file.size > 5 * 1024 * 1024) {
      this.sendError.set('حجم تصویر بیشتر از ۵ مگابایت است.');
      return;
    }

    if (!isImage && file.size > 10 * 1024 * 1024) {
      this.sendError.set('حجم فایل بیشتر از ۱۰ مگابایت است.');
      return;
    }

    this.sendError.set(null);
    this.selectedFile.set(file);
    this.selectedFileName.set(file.name);
  }

  clearFile(): void {
    this.selectedFile.set(null);
    this.selectedFileName.set('');
  }

  send(): void {
    const id = this.conversationId();

    if (!id || !this.canSend()) {
      return;
    }

    const text = this.draft().trim();
    const file = this.selectedFile();

    if (!text && !file) {
      return;
    }

    if (text.length > 2000) {
      this.sendError.set('متن پیام بیشتر از ۲۰۰۰ کاراکتر است.');
      return;
    }

    this.sending.set(true);
    this.sendError.set(null);

    const request = file ? this.chat.upload(id, file, text) : this.chat.send(id, text);

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (message) => {
        this.appendMessage(message);
        this.draft.set('');
        this.clearFile();
        this.sending.set(false);
        this.markRead();
        this.scrollToBottom();
      },
      error: () => {
        this.sending.set(false);
        this.sendError.set('ارسال پیام ناموفق بود. دوباره تلاش کنید.');
      },
    });
  }

  time(value: string): string {
    try {
      return new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(
        new Date(value),
      );
    } catch {
      return '';
    }
  }

  day(value: string): string {
    try {
      return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value));
    } catch {
      return '';
    }
  }

  size(bytes: number): string {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت`;
    }
    return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('fa-IR')} کیلوبایت`;
  }

  senderLabel(message: ChatMessage): string {
    return message.sender === 'admin'
      ? message.senderName || 'پشتیبانی'
      : message.senderName || 'مشتری';
  }
}
