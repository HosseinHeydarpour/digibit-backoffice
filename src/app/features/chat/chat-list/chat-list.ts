import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '@env/environment';
import { ChatRealtime } from '@core/services/chat-realtime';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import type { ChatConversationListItem } from '@shared/models/chat.model';
import { InputText } from 'primeng/inputtext';

import { ChatService } from '../services/chat.service';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-chat-list',
  imports: [FormsModule, RouterLink, PageHeader, EmptyState, ErrorState, InputText],
  templateUrl: './chat-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatList {
  private readonly chat = inject(ChatService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;

  readonly realtime = inject(ChatRealtime);
  readonly items = signal<readonly ChatConversationListItem[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly unreadOnly = signal(false);
  readonly query = signal('');
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  readonly settingsOpen = signal(false);
  readonly iconUrl = signal<string | null>(null);
  readonly iconPreview = computed(() => {
    const url = this.iconUrl();

    if (!url) {
      return null;
    }

    return url.startsWith('http') ? url : environment.SITE_URL + url;
  });
  readonly iconUploading = signal(false);
  readonly selectedIconName = signal('');
  selectedIconFile: File | null = null;

  searchText = '';

  constructor() {
    this.load();
    this.realtime.refreshUnread();
    this.realtime.refreshPresence();

    effect(() => {
      this.realtime.conversationsVersion();

      if (this.initialized) {
        untracked(() => this.load(true));
      }

      this.initialized = true;
    });

    this.destroyRef.onDestroy(() => {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
      }
    });
  }

  load(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }

    this.chat
      .list(this.query(), this.unreadOnly(), this.page(), PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (answer) => {
          this.items.set(answer.items ?? []);
          this.total.set(answer.total ?? 0);
          this.loading.set(false);
          this.error.set(null);
        },
        error: () => {
          this.loading.set(false);
          if (!silent) {
            this.error.set('بارگذاری گفتگوها ناموفق بود.');
          }
        },
      });
  }

  onSearch(value: string): void {
    this.searchText = value;
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => {
      this.query.set(value.trim());
      this.page.set(1);
      this.load();
    }, 300);
  }

  setUnread(unread: boolean): void {
    if (this.unreadOnly() === unread) {
      return;
    }
    this.unreadOnly.set(unread);
    this.page.set(1);
    this.load();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages()) {
      return;
    }
    this.page.set(page);
    this.load();
  }

  time(value: string): string {
    try {
      return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(value),
      );
    } catch {
      return '';
    }
  }

  openSettings(): void {
    this.settingsOpen.set(true);
    this.selectedIconFile = null;
    this.selectedIconName.set('');
    this.chat.widgetConfig().subscribe({
      next: (config) => this.iconUrl.set(config.iconUrl),
      error: () => undefined,
    });
  }

  closeSettings(): void {
    this.settingsOpen.set(false);
  }

  onIconSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedIconFile = null;
    this.selectedIconName.set('');

    if (!file) {
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.toast.error('فقط تصویر PNG، JPG یا WebP مجاز است.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.toast.error('حجم تصویر بیشتر از ۵ مگابایت است.');
      return;
    }

    this.selectedIconFile = file;
    this.selectedIconName.set(file.name);
  }

  uploadIcon(): void {
    if (!this.selectedIconFile || this.iconUploading()) {
      return;
    }

    this.iconUploading.set(true);
    this.chat.uploadIcon(this.selectedIconFile).subscribe({
      next: (answer) => {
        this.iconUrl.set(answer.iconUrl);
        this.selectedIconFile = null;
        this.selectedIconName.set('');
        this.iconUploading.set(false);
        this.toast.success('تصویر آیکون چت ذخیره شد.');
      },
      error: () => {
        this.iconUploading.set(false);
      },
    });
  }

  removeIcon(): void {
    if (this.iconUploading()) {
      return;
    }

    this.iconUploading.set(true);
    this.chat.removeIcon().subscribe({
      next: () => {
        this.iconUrl.set(null);
        this.selectedIconFile = null;
        this.selectedIconName.set('');
        this.iconUploading.set(false);
        this.toast.success('آیکون به حالت پیش‌فرض برگشت.');
      },
      error: () => {
        this.iconUploading.set(false);
      },
    });
  }
}
