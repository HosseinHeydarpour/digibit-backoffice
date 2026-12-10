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
import { RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { BlogPending } from '@core/services/blog-pending';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import type { Page, SelectOption } from '@shared/models';
import { COMMENT_STATUS_META } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import type { BlogComment, BlogPostListItem } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

const PAGE_SIZE = 10;

type CommentStatus = BlogComment['status'];

/**
 * Article comments queue — `/blog/comments` (BO-L13).
 *
 * Pending is the default filter, because that is the only reason to open the
 * page. Approve/reject paint the new badge immediately and reload after the
 * server agrees; a failed request rolls the override back and the interceptor
 * has already printed the reason.
 */
@Component({
  selector: 'app-blog-comments',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    FormsModule,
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
    Select,
    Tag,
    Textarea,
  ],
  templateUrl: './blog-comments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlogComments {
  private readonly blog = inject(BlogService);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly pending = inject(BlogPending);

  private readonly destroyRef = inject(DestroyRef);

  private readonly permissions = inject(PERMISSIONS);

  readonly page = signal<Page<BlogComment> | null>(null);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  readonly status = signal<CommentStatus | ''>('pending');

  readonly postId = signal('');

  readonly pageNumber = signal(1);

  readonly queryControl = new FormControl('', { nonNullable: true });

  readonly posts = signal<SelectOption<string>[]>([]);

  readonly replying = signal<BlogComment | null>(null);

  readonly replyText = new FormControl('', { nonNullable: true });

  private readonly overrides = signal<ReadonlyMap<string, CommentStatus>>(new Map());

  readonly items = computed(() =>
    (this.page()?.items ?? []).map((comment) => ({
      ...comment,
      status: this.overrides().get(comment.id) ?? comment.status,
    })),
  );

  readonly total = computed(() => this.page()?.total ?? 0);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  readonly hasFilters = computed(
    () => this.status() !== '' || this.postId() !== '' || this.queryControl.value.trim() !== '',
  );

  readonly canManage = computed(() => this.permissions().includes('blog.manage'));

  readonly statusOptions: SelectOption<CommentStatus | ''>[] = [
    { label: 'همهٔ وضعیت‌ها', value: '' },
    { label: 'در انتظار تأیید', value: 'pending' },
    { label: 'تأییدشده', value: 'approved' },
    { label: 'ردشده', value: 'rejected' },
  ];

  readonly postOptions = computed<SelectOption<string>[]>(() => [
    { label: 'همهٔ مقالات', value: '' },
    ...this.posts(),
  ]);

  constructor() {
    this.queryControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageNumber.set(1);
        this.load();
      });

    this.loadPosts();
    this.load();
  }

  statusMeta(status: CommentStatus) {
    return COMMENT_STATUS_META[status];
  }

  onStatusChange(value: CommentStatus | ''): void {
    this.status.set(value);
    this.pageNumber.set(1);
    this.load();
  }

  onPostChange(value: string): void {
    this.postId.set(value);
    this.pageNumber.set(1);
    this.load();
  }

  clearFilters(): void {
    this.status.set('');
    this.postId.set('');
    this.queryControl.setValue('');
    this.pageNumber.set(1);
    this.load();
  }

  retry(): void {
    this.load();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.pageNumber()) {
      return;
    }

    this.pageNumber.set(page);
    this.load();
  }

  async approve(comment: BlogComment): Promise<void> {
    if (!this.canManage()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `دیدگاه «${comment.authorName}» تأیید و در سایت نمایش داده شود؟`,
      header: 'تأیید دیدگاه',
      acceptLabel: 'تأیید',
    });

    if (!confirmed) {
      return;
    }

    this.applyOverride(comment.id, 'approved');
    this.blog.approveComment(comment.id).subscribe({
      next: () => {
        this.toast.success('دیدگاه تأیید شد.');
        this.afterModeration();
      },
      error: () => this.applyOverride(comment.id, comment.status),
    });
  }

  reject(comment: BlogComment): void {
    if (!this.canManage()) {
      return;
    }

    this.applyOverride(comment.id, 'rejected');
    this.blog.rejectComment(comment.id).subscribe({
      next: () => {
        this.toast.success('دیدگاه رد شد.');
        this.afterModeration();
      },
      error: () => this.applyOverride(comment.id, comment.status),
    });
  }

  openReply(comment: BlogComment): void {
    if (!this.canManage() || comment.status !== 'approved') {
      return;
    }

    this.replyText.setValue(comment.adminReply ?? '');
    this.replying.set(comment);
  }

  onReplyVisibility(open: boolean): void {
    if (!open) {
      this.replying.set(null);
    }
  }

  saveReply(): void {
    const comment = this.replying();

    if (!comment) {
      return;
    }

    const reply = this.replyText.value.trim();

    if (reply.length === 0) {
      return;
    }

    this.blog.replyToComment(comment.id, reply).subscribe({
      next: () => {
        this.replying.set(null);
        this.toast.success('پاسخ ذخیره شد.');
        this.load();
      },
    });
  }

  private afterModeration(): void {
    this.load();
    this.pending.refresh();
  }

  private applyOverride(id: string, status: CommentStatus): void {
    const next = new Map(this.overrides());
    next.set(id, status);
    this.overrides.set(next);
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.blog
      .comments({
        status: this.status(),
        postId: this.postId() || undefined,
        page: this.pageNumber(),
        pageSize: PAGE_SIZE,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.loading.set(false);
          this.page.set(page);
          this.overrides.set(new Map());
        },
        error: () => {
          this.loading.set(false);
          this.error.set('دریافت دیدگاه‌های وبلاگ ناموفق بود.');
        },
      });
  }

  private loadPosts(): void {
    this.blog
      .list({ page: 1, pageSize: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) =>
          this.posts.set(
            page.items.map((post: BlogPostListItem) => ({ label: post.title, value: post.id })),
          ),
        error: () => this.posts.set([]),
      });
  }
}
