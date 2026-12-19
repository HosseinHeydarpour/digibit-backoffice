import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ChatRealtime } from '@core/services/chat-realtime';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { environment } from '@env/environment';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import type { ChatConversationListItem } from '@shared/models/chat.model';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Textarea } from 'primeng/textarea';

import {
  CHAT_DEFAULT_STATE,
  chatStateEqual,
  chatStateFromParams,
  chatStateToQueryParams,
} from '../chat-list-state';
import type { ChatListState } from '../chat-list-state';
import { ChatService } from '../services/chat.service';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-chat-list',
  imports: [
    FormsModule,
    RouterLink,
    PageHeader,
    EmptyState,
    ErrorState,
    Dialog,
    InputText,
    Textarea,
    Checkbox,
  ],
  templateUrl: './chat-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatList {
  private readonly chat = inject(ChatService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;
  private settingsFocus: HTMLElement | null = null;

  readonly realtime = inject(ChatRealtime);
  readonly settingsButton = viewChild<ElementRef<HTMLButtonElement>>('settingsButton');
  readonly items = signal<readonly ChatConversationListItem[]>([]);
  readonly total = signal(0);
  readonly state = signal<ChatListState>(CHAT_DEFAULT_STATE);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly query = computed(() => this.state().query);
  readonly unreadOnly = computed(() => this.state().unreadOnly);
  readonly page = computed(() => this.state().page);
  readonly hasFilters = computed(() => {
    const state = this.state();

    return state.query !== '' || state.unreadOnly;
  });
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  readonly selectedCount = computed(() => this.selectedIds().size);
  readonly allVisibleSelected = computed(() => {
    const list = this.items();

    return list.length > 0 && list.every((item) => this.selectedIds().has(item.id));
  });
  readonly deleting = signal(false);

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
  readonly promptText = signal<string | null>(null);
  readonly promptDraft = signal('');
  readonly promptSaving = signal(false);
  readonly promptDirty = computed(() => this.promptDraft().trim() !== (this.promptText() ?? ''));
  selectedIconFile: File | null = null;

  searchText = '';

  constructor() {
    let loaded = false;

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = chatStateFromParams(params);

      if (chatStateEqual(next, this.state())) {
        return;
      }

      this.state.set(next);
      this.searchText = next.query;
      this.load();
      loaded = true;
    });

    if (!loaded) {
      this.load();
    }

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

    const state = this.state();
    this.chat
      .list(state.query, state.unreadOnly, state.page, PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (answer) => {
          const pageItems = answer.items ?? [];
          const total = answer.total ?? 0;
          const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
          this.items.set(pageItems);
          this.total.set(total);
          this.selectedIds.update(
            (current) =>
              new Set([...current].filter((id) => pageItems.some((item) => item.id === id))),
          );
          this.loading.set(false);
          this.error.set(null);

          if (this.state().page > totalPages) {
            this.writeState({ ...this.state(), page: totalPages });
          }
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
      this.searchTimer = null;
      this.writeState({ ...this.state(), query: value.trim(), page: 1 });
    }, 300);
  }

  setUnread(unread: boolean): void {
    this.writeState({ ...this.state(), unreadOnly: unread, page: 1 });
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages()) {
      return;
    }
    this.writeState({ ...this.state(), page });
  }

  clearFilters(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }
    this.searchText = '';
    this.writeState(CHAT_DEFAULT_STATE);
  }

  isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  toggleSelected(id: string, checked: boolean): void {
    this.selectedIds.update((current) => {
      const next = new Set(current);

      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }

      return next;
    });
  }

  toggleSelectAll(checked: boolean): void {
    const visibleIds = this.items().map((item) => item.id);

    this.selectedIds.update((current) => {
      const next = new Set(current);

      for (const id of visibleIds) {
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }

      return next;
    });
  }

  async deleteOne(item: ChatConversationListItem): Promise<void> {
    if (this.deleting()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `گفتگوی «${item.customerName}» با همهٔ پیام‌ها و پیوست‌ها برای همیشه حذف شود؟`,
      header: 'حذف گفتگو',
      acceptLabel: 'حذف گفتگو',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.deleting.set(true);
    this.chat.remove(item.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.selectedIds.update((current) => {
          const next = new Set(current);
          next.delete(item.id);
          return next;
        });
        this.toast.success('گفتگو حذف شد.');
        this.realtime.refreshUnread();
        this.load();
      },
      error: () => {
        this.deleting.set(false);
      },
    });
  }

  async deleteSelected(): Promise<void> {
    if (this.deleting() || this.selectedCount() === 0) {
      return;
    }

    const ids = [...this.selectedIds()];
    const confirmed = await this.confirm.confirm({
      message: `${ids.length} گفتگوی انتخاب‌شده با همهٔ پیام‌ها و پیوست‌ها برای همیشه حذف شوند؟`,
      header: 'حذف گفتگوهای انتخاب‌شده',
      acceptLabel: 'حذف انتخاب‌شده‌ها',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.deleting.set(true);
    this.chat.removeMany(ids).subscribe({
      next: () => {
        this.deleting.set(false);
        this.selectedIds.set(new Set());
        this.toast.success('گفتگوهای انتخاب‌شده حذف شدند.');
        this.realtime.refreshUnread();
        this.load();
      },
      error: () => {
        this.deleting.set(false);
      },
    });
  }

  async deleteAll(): Promise<void> {
    if (this.deleting()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: 'همهٔ گفتگوهای چت آنلاین با پیام‌ها و پیوست‌هایشان برای همیشه حذف شوند؟',
      header: 'حذف همهٔ گفتگوها',
      acceptLabel: 'حذف همه',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.deleting.set(true);
    this.chat.removeAll().subscribe({
      next: () => {
        this.deleting.set(false);
        this.selectedIds.set(new Set());
        this.toast.success('همهٔ گفتگوها حذف شدند.');
        this.realtime.refreshUnread();
        this.load();
      },
      error: () => {
        this.deleting.set(false);
      },
    });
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
    this.settingsFocus =
      this.settingsButton()?.nativeElement ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    this.settingsOpen.set(true);
    this.selectedIconFile = null;
    this.selectedIconName.set('');
    this.promptText.set(null);
    this.promptDraft.set('');
    this.promptSaving.set(false);
    this.chat.widgetConfig().subscribe({
      next: (config) => {
        this.iconUrl.set(config.iconUrl);
        this.promptText.set(config.promptText ?? null);
        this.promptDraft.set(config.promptText ?? '');
      },
      error: () => undefined,
    });
  }

  onPromptChange(value: string): void {
    this.promptDraft.set(value);
  }

  savePrompt(): void {
    if (this.promptSaving()) {
      return;
    }

    const text = this.promptDraft().trim();

    if (text.length > 160) {
      this.toast.error('متن پیام حداکثر ۱۶۰ کاراکتر است.');
      return;
    }

    this.persistPrompt(text, 'متن پیام چت ذخیره شد.');
  }

  resetPrompt(): void {
    if (this.promptSaving() || !this.promptText()) {
      return;
    }

    this.persistPrompt('', 'پیام پیش‌فرض چت برگشت.');
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.settingsOpen() || document.querySelector('.p-confirmdialog')) {
      return;
    }

    this.closeSettings();
  }

  onSettingsVisibility(visible: boolean): void {
    if (visible) {
      this.settingsOpen.set(true);
      return;
    }

    this.closeSettings();
  }

  closeSettings(): void {
    if (!this.settingsOpen()) {
      return;
    }

    this.settingsOpen.set(false);
    const target = this.settingsFocus;
    this.settingsFocus = null;

    if (target && document.contains(target)) {
      setTimeout(() => target.focus(), 0);
    }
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

  async removeIcon(): Promise<void> {
    if (this.iconUploading()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: 'آیکون سفارشی ویجت چت حذف شود و آیکون پیش‌فرض برگردد؟',
      header: 'بازگردانی آیکون پیش‌فرض',
      acceptLabel: 'حذف تصویر',
      danger: true,
    });

    if (!confirmed) {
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

  private persistPrompt(text: string, successMessage: string): void {
    this.promptSaving.set(true);
    this.chat.updatePrompt(text).subscribe({
      next: (answer) => {
        this.promptText.set(answer.promptText);
        this.promptDraft.set(answer.promptText ?? '');
        this.promptSaving.set(false);
        this.toast.success(successMessage);
      },
      error: () => {
        this.promptSaving.set(false);
      },
    });
  }

  private writeState(next: ChatListState): void {
    if (chatStateEqual(next, this.state())) {
      return;
    }

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: chatStateToQueryParams(next),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
