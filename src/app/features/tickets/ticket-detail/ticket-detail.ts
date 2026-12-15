import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CURRENT_USER } from '@core/auth/current-user.token';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { TicketUnread } from '@core/services/ticket-unread';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { SelectOption, TicketStatus } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';

import type { TicketAgent, TicketDetail } from '../models/ticket.model';
import { TicketsService } from '../services/tickets.service';
import { ticketDepartment, ticketNumber as displayTicketNumber } from '../ticket-display';
import { TICKET_PRIORITY_META, TICKET_TRANSITIONS, ticketStatusMeta } from '../ticket-labels';

import type { TicketDetailResult } from './ticket-detail.resolver';

type AttachmentKind = 'image' | 'pdf' | 'word' | 'file';

interface PendingAttachment {
  readonly key: string;
  readonly file: File;
  readonly kind: AttachmentKind;
  readonly label: string;
  readonly sizeLabel: string;
  readonly previewUrl: string;
}

const ATTACHMENT_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'doc', 'docx'];
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

function attachmentKind(file: File): AttachmentKind {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (file.type.startsWith('image/')) return 'image';
  if (file.type === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (extension === 'doc' || extension === 'docx' || file.type.includes('word')) return 'word';
  return 'file';
}

function attachmentLabel(kind: AttachmentKind): string {
  if (kind === 'image') return 'IMG';
  if (kind === 'pdf') return 'PDF';
  if (kind === 'word') return 'DOC';
  return 'FILE';
}

function attachmentSize(bytes: number): string {
  const kb = bytes / 1024;
  const format = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: kb < 1024 ? 0 : 1 });
  const shown = kb < 1024 ? Math.max(1, Math.round(kb)) : kb / 1024;
  return kb < 1024 ? `${format.format(shown)} کیلوبایت` : `${format.format(shown)} مگابایت`;
}

/**
 * One ticket and its thread — `/tickets/:id` (BO-O02..O05).
 *
 * The resolver hands the page the complete ticket, so the thread paints in one
 * pass. Mutations (reply, status, assignee) return the SAME full record, and
 * `live` swaps it in; the resolver stays the baseline for a retry.
 *
 * The composer's contract is the one the task asks for: Enter sends,
 * Shift+Enter inserts a newline, Ctrl+Enter sends too, an empty box sends
 * nothing, and a failed send keeps the text.
 */
@Component({
  selector: 'app-ticket-detail',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    PageHeader,
    EmptyState,
    ErrorState,
    LoadingDirective,
    PersianDatePipe,
    PersianDigitsPipe,
    ButtonDirective,
    Select,
    Tag,
    Textarea,
  ],
  templateUrl: './ticket-detail.html',
  styleUrl: './ticket-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketDetailPage {
  private readonly tickets = inject(TicketsService);

  private readonly unread = inject(TicketUnread);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly router = inject(Router);

  private readonly destroyRef = inject(DestroyRef);

  private readonly permissions = inject(PERMISSIONS);

  protected readonly currentUser = inject(CURRENT_USER);

  readonly detail = input<TicketDetailResult | null>(null);

  private readonly live = signal<TicketDetail | null>(null);

  readonly ticket = computed<TicketDetail | null>(() => {
    const live = this.live();

    if (live) return live;

    const result = this.detail();

    return result && 'ticket' in result ? result.ticket : null;
  });

  readonly loadError = computed<string | null>(() => {
    const result = this.detail();

    return result && 'error' in result ? result.error : null;
  });

  readonly canManage = computed(() => this.permissions().includes('tickets.manage'));

  /** Reopening a closed ticket is the same support action as changing a status. */
  readonly canReopen = computed(() => this.permissions().includes('tickets.manage'));

  readonly agents = signal<TicketAgent[]>([]);

  readonly sending = signal(false);

  readonly actionError = signal<string | null>(null);

  readonly bodyControl = new FormControl('', { nonNullable: true });

  readonly attachments = signal<PendingAttachment[]>([]);

  readonly fileError = signal<string | null>(null);

  private attachmentSequence = 0;

  readonly statusOptions = computed<SelectOption<TicketStatus>[]>(() => {
    const ticket = this.ticket();

    if (!ticket) return [];

    return (TICKET_TRANSITIONS[ticket.status] ?? [])
      .filter((status) => status !== 'open' || this.canReopen())
      .map((status) => ({ label: ticketStatusMeta(status).label, value: status }));
  });

  readonly assigneeOptions = computed<SelectOption<string>[]>(() => {
    const me = this.currentUser()?.id;

    return [
      { label: 'بدون کارشناس', value: '' },
      ...this.agents().map((agent) => ({
        label: agent.id === me ? `${agent.name} (من)` : agent.name,
        value: agent.id,
      })),
    ];
  });

  readonly hasAgentReply = computed(() =>
    (this.ticket()?.messages ?? []).some((message) => message.author === 'agent'),
  );

  constructor() {
    // The GET already marked it read; the sidebar badge is a different request.
    this.unread.refresh();

    this.destroyRef.onDestroy(() => this.releaseAttachmentUrls());

    if (this.canManage()) {
      this.tickets
        .agents()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (agents) => this.agents.set(agents), error: () => undefined });
    }
  }

  statusMeta(status: TicketStatus) {
    return ticketStatusMeta(status);
  }

  priorityMeta(priority: TicketDetail['priority']) {
    return TICKET_PRIORITY_META[priority];
  }

  isAgent(message: { author: 'customer' | 'agent' }): boolean {
    return message.author === 'agent';
  }

  /** Short customer-facing number: `#45678` rather than the storage code. */
  readonly ticketNumber = displayTicketNumber;

  /** A display department derived from the subject, matching the storefront. */
  readonly department = ticketDepartment;

  isImage(file: { contentType?: string | null }): boolean {
    return file.contentType?.startsWith('image/') === true;
  }

  fileKind(file: { name: string; contentType?: string | null }): string {
    if (this.isImage(file)) return 'is-image';
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (file.contentType === 'application/pdf' || extension === 'pdf') return 'is-pdf';
    if (extension === 'doc' || extension === 'docx') return 'is-word';
    return 'is-file';
  }

  fileIcon(file: { name: string; contentType?: string | null }): string {
    const kind = this.fileKind(file);
    if (kind === 'is-pdf') return 'pi pi-file-pdf';
    if (kind === 'is-word') return 'pi pi-file-word';
    if (kind === 'is-image') return 'pi pi-image';
    return 'pi pi-file';
  }

  formatSize(size: number): string {
    const kb = Math.max(1, Math.round(size / 1024));
    return `${new Intl.NumberFormat('fa-IR').format(kb)} کیلوبایت`;
  }

  onFilesPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const chosen = Array.from(input.files ?? []);
    input.value = '';

    if (chosen.length === 0) return;

    const rejected: string[] = [];
    const current = this.attachments();
    const added: PendingAttachment[] = [];

    for (const file of chosen) {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      const duplicate = [...current, ...added].some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified,
      );

      if (duplicate) continue;

      if (!ATTACHMENT_EXTENSIONS.includes(extension) || file.size > MAX_ATTACHMENT_BYTES) {
        rejected.push(file.name);
        continue;
      }

      const kind = attachmentKind(file);
      this.attachmentSequence += 1;
      added.push({
        key: `attachment-${this.attachmentSequence}`,
        file,
        kind,
        label: attachmentLabel(kind),
        sizeLabel: attachmentSize(file.size),
        previewUrl: URL.createObjectURL(file),
      });
    }

    this.attachments.set([...current, ...added]);
    this.fileError.set(
      rejected.length > 0
        ? `پیوست‌های زیر مجاز نیستند (فقط تصویر، PDF یا سند Word تا ۵ مگابایت): ${rejected.join('، ')}`
        : null,
    );
  }

  removeAttachment(key: string): void {
    const target = this.attachments().find((item) => item.key === key);

    if (target) URL.revokeObjectURL(target.previewUrl);

    this.attachments.update((items) => items.filter((item) => item.key !== key));
    this.fileError.set(null);
  }

  previewAttachment(item: PendingAttachment): void {
    window.open(item.previewUrl, '_blank', 'noopener');
  }

  private clearAttachments(): void {
    this.releaseAttachmentUrls();
    this.attachments.set([]);
    this.fileError.set(null);
  }

  private releaseAttachmentUrls(): void {
    for (const item of this.attachments()) URL.revokeObjectURL(item.previewUrl);
  }

  /** Closing without a single agent answer confirms with a warning (tc 10). */
  async changeStatus(status: string): Promise<void> {
    const ticket = this.ticket();

    if (!ticket || !this.canManage() || status === ticket.status) {
      return;
    }

    const target = status as TicketStatus;
    const closingWithoutReply = target === 'closed' && !this.hasAgentReply();
    const confirmed = await this.confirm.confirm({
      message: closingWithoutReply
        ? 'این تیکت هنوز پاسخ کارشناس ندارد؛ با این حال بسته شود؟'
        : `وضعیت تیکت به «${ticketStatusMeta(target).label}» تغییر کند؟`,
      header: 'تغییر وضعیت تیکت',
      acceptLabel: 'تغییر',
      rejectLabel: 'انصراف',
      danger: closingWithoutReply,
    });

    if (!confirmed) {
      return;
    }

    this.actionError.set(null);

    this.tickets
      .changeStatus(ticket.id, { status: target })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.live.set(updated);
          this.toast.success('وضعیت تیکت به‌روز شد.');
        },
        error: () => this.actionError.set('تغییر وضعیت ناموفق بود.'),
      });
  }

  changeAssignee(userId: string): void {
    const ticket = this.ticket();

    if (!ticket || !this.canManage()) {
      return;
    }

    this.actionError.set(null);

    this.tickets
      .assign(ticket.id, { userId: userId === '' ? null : userId })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.live.set(updated);
          this.toast.success('کارشناس مسئول به‌روز شد.');
        },
        error: () => this.actionError.set('تخصیص تیکت ناموفق بود.'),
      });
  }

  onComposerKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey) {
      return;
    }

    event.preventDefault();
    void this.send();
  }

  async send(): Promise<void> {
    const ticket = this.ticket();
    const body = this.bodyControl.value.trim();

    if (!ticket || !this.canManage() || body === '' || this.sending()) {
      return;
    }

    this.sending.set(true);
    this.actionError.set(null);
    this.fileError.set(null);

    const files = [...this.attachments()];
    let updated: TicketDetail;

    try {
      updated = await firstValueFrom(this.tickets.reply(ticket.id, { body }));
    } catch {
      this.sending.set(false);
      this.actionError.set('ارسال پاسخ ناموفق بود؛ متن حفظ شد.');
      return;
    }

    const messageId = updated.messages.at(-1)?.id;
    const uploadErrors: string[] = [];

    for (const item of files) {
      try {
        await firstValueFrom(this.tickets.uploadAttachment(ticket.id, item.file, messageId));
      } catch (error) {
        const reason = error instanceof ApiError ? error.message : 'ارسال نشد';
        uploadErrors.push(`${item.file.name}: ${reason}`);
      }
    }

    let finalTicket = updated;

    if (files.length > 0) {
      try {
        finalTicket = await firstValueFrom(this.tickets.get(ticket.id));
      } catch {
        // The reply is already saved; the next load picks up the attachments.
      }
    }

    this.sending.set(false);
    this.live.set(finalTicket);
    this.bodyControl.setValue('');
    this.clearAttachments();
    this.unread.refresh();

    if (uploadErrors.length > 0) {
      this.actionError.set(
        `پاسخ ارسال شد، اما این پیوست‌ها ارسال نشدند: ${uploadErrors.join('، ')}`,
      );
    }

    this.toast.success('پاسخ ارسال شد.');
  }

  reload(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }
}
