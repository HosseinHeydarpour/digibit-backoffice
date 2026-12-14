import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ApiError } from '@shared/models';
import type { Page } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import type { ContactMessage } from '../models/contact.model';
import { ContactsService } from '../services/contacts.service';

const PAGE_SIZE = 10;

/**
 * Contact inbox — `/contacts` (UI-009).
 *
 * The public contact form wrote rows that only the database could see; this
 * page is the read side. Opening a message marks it read on the server (so a
 * second agent's badge agrees), and the unread count is refreshed after every
 * open, toggle and delete instead of being derived from the fetched page.
 */
@Component({
  selector: 'app-contacts-list',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    PageHeader,
    EmptyState,
    ErrorState,
    PersianDatePipe,
    PersianDigitsPipe,
    ButtonDirective,
    Dialog,
    IconField,
    InputIcon,
    InputText,
    ToggleSwitch,
  ],
  templateUrl: './contacts-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactsList {
  private readonly contacts = inject(ContactsService);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly destroyRef = inject(DestroyRef);

  readonly page = signal<Page<ContactMessage> | null>(null);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  readonly unreadOnly = signal(false);

  readonly pageNumber = signal(1);

  readonly unreadCount = signal(0);

  readonly selected = signal<ContactMessage | null>(null);

  readonly selectedError = signal<string | null>(null);

  readonly queryControl = new FormControl('', { nonNullable: true });

  readonly items = computed(() => this.page()?.items ?? []);

  readonly total = computed(() => this.page()?.total ?? 0);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  readonly hasFilters = computed(() => this.unreadOnly() || this.queryControl.value.trim() !== '');

  constructor() {
    this.queryControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageNumber.set(1);
        this.load();
      });

    this.load();
    this.refreshUnread();
  }

  toggleUnread(value: boolean): void {
    this.unreadOnly.set(value);
    this.pageNumber.set(1);
    this.load();
  }

  clearFilters(): void {
    this.unreadOnly.set(false);
    this.queryControl.setValue('', { emitEvent: false });
    this.pageNumber.set(1);
    this.load();
  }

  open(message: ContactMessage): void {
    this.selectedError.set(null);
    this.selected.set(message);

    if (message.isRead) {
      return;
    }

    this.contacts.setRead(message.id, true).subscribe({
      next: () => {
        this.selected.set({ ...message, isRead: true });
        this.refreshUnread();
        this.patchRow(message.id, true);
      },
      // Reading a message must still work when the read receipt fails; the
      // badge simply stays stale until the next load.
      error: () => undefined,
    });
  }

  onDialogVisibility(open: boolean): void {
    if (!open) {
      this.selected.set(null);
    }
  }

  toggleRead(message: ContactMessage): void {
    this.selectedError.set(null);

    this.contacts.setRead(message.id, !message.isRead).subscribe({
      next: () => {
        this.selected.set({ ...message, isRead: !message.isRead });
        this.patchRow(message.id, !message.isRead);
        this.refreshUnread();
        this.toast.success(message.isRead ? 'پیام خوانده‌نشده شد.' : 'پیام خوانده شد.');
      },
      error: (error: unknown) =>
        this.selectedError.set(
          error instanceof ApiError ? error.message : 'تغییر وضعیت خواندن ناموفق بود.',
        ),
    });
  }

  async remove(message: ContactMessage): Promise<void> {
    const confirmed = await this.confirm.confirm({
      message: `پیام «${message.subject}» از ${message.name} حذف شود؟`,
      header: 'حذف پیام',
      acceptLabel: 'حذف',
      rejectLabel: 'انصراف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.contacts.remove(message.id).subscribe({
      next: () => {
        this.toast.success('پیام حذف شد.');
        this.selected.set(null);
        this.load();
        this.refreshUnread();
      },
      error: () => this.error.set('حذف پیام ناموفق بود.'),
    });
  }

  goToPage(page: number): void {
    const next = Math.min(Math.max(1, page), this.totalPages());

    if (next === this.pageNumber()) {
      return;
    }

    this.pageNumber.set(next);
    this.load();
  }

  retry(): void {
    this.load();
  }

  private patchRow(id: string, isRead: boolean): void {
    this.page.update((page) =>
      page === null
        ? page
        : {
            ...page,
            items: page.items.map((row) => (row.id === id ? { ...row, isRead } : row)),
          },
    );
  }

  private refreshUnread(): void {
    this.contacts.unreadCount().subscribe({
      next: (count) => this.unreadCount.set(count),
      error: () => undefined,
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.contacts
      .list({
        unreadOnly: this.unreadOnly(),
        query: this.queryControl.value,
        page: this.pageNumber(),
        pageSize: PAGE_SIZE,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.loading.set(false);
          this.page.set(page);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('دریافت پیام‌های تماس ناموفق بود');
        },
      });
  }
}
