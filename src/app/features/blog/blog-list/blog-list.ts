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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import type { Page, SelectOption } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Paginator } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { blogSeoIncomplete } from '../blog-health';
import {
  BLOG_PAGE_SIZES,
  DEFAULT_BLOG_STATE,
  blogStateEqual,
  blogStateFromParams,
  blogStateToQuery,
  blogStateToQueryParams,
} from '../blog-list-state';
import type { BlogListState } from '../blog-list-state';
import { blogStatusMeta } from '../blog-status';
import type {
  BlogCategory,
  BlogPostFilterStatus,
  BlogPostListItem,
  BlogPostStatus,
} from '../models/blog.model';
import { BlogService } from '../services/blog.service';

/**
 * The articles table — `/blog` (BO-L09).
 *
 * Filters and paging ARE the URL (`?q=&status=&category=&page=&size=`), so a
 * filtered list is shareable and Back/Forward walk the same history the user
 * clicked. One state signal feeds both the request and the controls, which is
 * what stops a filter and the paginator from fetching two different pages.
 */
@Component({
  selector: 'app-blog-list',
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
    IconField,
    InputIcon,
    InputText,
    Paginator,
    Select,
    Tag,
  ],
  templateUrl: './blog-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlogList {
  private readonly blog = inject(BlogService);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);

  private readonly destroyRef = inject(DestroyRef);

  private readonly permissions = inject(PERMISSIONS);

  readonly state = signal<BlogListState>(DEFAULT_BLOG_STATE);

  readonly page = signal<Page<BlogPostListItem> | null>(null);

  readonly categories = signal<BlogCategory[]>([]);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  readonly queryControl = new FormControl('', { nonNullable: true });

  readonly canManage = computed(() => this.permissions().includes('blog.manage'));

  readonly canPublish = computed(() => this.permissions().includes('blog.publish'));

  readonly statusOptions: SelectOption<BlogPostFilterStatus>[] = [
    { label: 'همهٔ وضعیت‌ها', value: '' },
    { label: 'پیش‌نویس', value: 'draft' },
    { label: 'زمان‌بندی‌شده', value: 'scheduled' },
    { label: 'منتشرشده', value: 'published' },
  ];

  readonly pageSizeOptions: SelectOption<number>[] = BLOG_PAGE_SIZES.map((size) => ({
    label: `${size} در صفحه`,
    value: size,
  }));

  readonly categoryOptions = computed<SelectOption<string>[]>(() => [
    { label: 'همهٔ دسته‌ها', value: '' },
    ...this.categories().map((category) => ({ label: category.name, value: category.id })),
  ]);

  readonly items = computed(() => this.page()?.items ?? []);

  readonly total = computed(() => this.page()?.total ?? 0);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.state().size)));

  readonly hasFilters = computed(() => {
    const state = this.state();

    return state.query !== '' || state.status !== '' || state.categoryId !== '';
  });

  readonly first = computed(() => (this.state().page - 1) * this.state().size);

  constructor() {
    let loaded = false;

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = blogStateFromParams(params);

      if (blogStateEqual(next, this.state())) {
        return;
      }

      this.state.set(next);
      this.queryControl.setValue(next.query, { emitEvent: false });
      this.load();
      loaded = true;
    });

    this.queryControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.writeState({ ...this.state(), query, page: 1 });
      });

    this.loadCategories();

    // `queryParamMap` emits synchronously, so an unfiltered URL lands here with
    // `loaded` still false and needs its first request.
    if (!loaded) {
      this.load();
    }
  }

  statusMeta(status: BlogPostStatus) {
    return blogStatusMeta(status);
  }

  seoIncomplete(post: BlogPostListItem): boolean {
    return blogSeoIncomplete(post);
  }

  onStatusChange(status: BlogPostFilterStatus): void {
    this.writeState({ ...this.state(), status, page: 1 });
  }

  onCategoryChange(categoryId: string): void {
    this.writeState({ ...this.state(), categoryId, page: 1 });
  }

  onPageChange(event: PaginatorState): void {
    const page = Math.floor((event.first ?? 0) / (event.rows ?? this.state().size)) + 1;
    this.writeState({
      ...this.state(),
      page,
      size: (event.rows as BlogListState['size']) ?? this.state().size,
    });
  }

  clearFilters(): void {
    this.writeState({ ...DEFAULT_BLOG_STATE, size: this.state().size });
  }

  retry(): void {
    this.load();
  }

  newArticle(): void {
    if (this.canManage()) {
      void this.router.navigate(['/blog/new']);
    }
  }

  openPreview(post: BlogPostListItem): void {
    window.open(this.blog.siteUrl(post.slug), '_blank', 'noopener');
  }

  async remove(post: BlogPostListItem): Promise<void> {
    if (!this.canManage()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `مقالهٔ «${post.title}» حذف شود؟ از سایت، دسته‌ها و نقشهٔ سایت خارج می‌شود.`,
      header: 'حذف مقاله',
      acceptLabel: 'حذف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.blog.remove(post.id).subscribe({
      next: () => {
        this.toast.success('مقاله حذف شد.');
        this.load();
        this.loadCategories();
      },
    });
  }

  async togglePublish(post: BlogPostListItem): Promise<void> {
    if (!this.canPublish()) {
      return;
    }

    const publishing = post.effectiveStatus !== 'published';
    const confirmed = await this.confirm.confirm({
      message: publishing
        ? `مقالهٔ «${post.title}» همین حالا منتشر شود؟`
        : `انتشار مقالهٔ «${post.title}» لغو شود و به پیش‌نویس برگردد؟`,
      header: publishing ? 'انتشار مقاله' : 'لغو انتشار',
      acceptLabel: publishing ? 'انتشار' : 'لغو انتشار',
      danger: !publishing,
    });

    if (!confirmed) {
      return;
    }

    const request = publishing ? this.blog.publish(post.id) : this.blog.unpublish(post.id);
    request.subscribe({
      next: () => {
        this.toast.success(publishing ? 'مقاله منتشر شد.' : 'انتشار مقاله لغو شد.');
        this.load();
      },
    });
  }

  private writeState(next: BlogListState): void {
    if (blogStateEqual(next, this.state())) {
      return;
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: blogStateToQueryParams(next),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.blog
      .list(blogStateToQuery(this.state()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.loading.set(false);
          this.page.set(page);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('دریافت مقالات ناموفق بود.');
        },
      });
  }

  private loadCategories(): void {
    this.blog
      .categories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) =>
          this.categories.set(categories.filter((category) => category.isActive)),
        error: () => this.categories.set([]),
      });
  }
}
