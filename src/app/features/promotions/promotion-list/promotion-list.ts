import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Subject, Subscription, debounceTime } from 'rxjs';

import type { Promotion, PromotionListItem, PromotionOverlap } from '../models/promotion.model';
import { PromotionForm } from '../promotion-form/promotion-form';
import {
  PROMOTION_STATUS_META,
  promotionStatus,
  promotionValueLabel,
  type PromotionStatus,
} from '../promotion-status';
import { PromotionsService } from '../services/promotions.service';

const PAGE_SIZE = 10;

/**
 * `/promotions` — automatic discounts (BO-PR-03, BO-PR-06, BO-PR-07).
 *
 * One row answers: what, how much, where, when, and whether it can apply now.
 * The overlap banner is informational — several promotions may cover a product,
 * and the server applies the single best one; the admin is warned, not blocked.
 */
@Component({
  selector: 'app-promotion-list',
  imports: [
    ButtonDirective,
    Dialog,
    EmptyState,
    ErrorState,
    FormsModule,
    IconField,
    InputIcon,
    InputText,
    LoadingBlock,
    PageHeader,
    PersianDatePipe,
    PersianDigitsPipe,
    PromotionForm,
    RouterLink,
    Select,
    TableModule,
  ],
  templateUrl: './promotion-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromotionList implements OnInit, OnDestroy {
  private readonly promotions = inject(PromotionsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly permissions = inject(PERMISSIONS);

  readonly rows = signal<readonly PromotionListItem[] | null>(null);

  readonly total = signal(0);

  readonly failed = signal(false);

  readonly search = signal('');

  readonly active = signal<boolean | ''>('');

  readonly page = signal(1);

  readonly pageSize = PAGE_SIZE;

  readonly overlaps = signal<PromotionOverlap | null>(null);

  readonly overlapCount = computed(() => this.overlaps()?.count ?? 0);

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly filtered = computed(() => this.search().trim() !== '' || this.active() !== '');

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  /** `p-table` takes a mutable array; the signal stays readonly. */
  readonly tableRows = computed(() => [...(this.rows() ?? [])]);

  readonly dialogOpen = signal(false);

  readonly formSaving = signal(false);

  readonly editing = signal<Promotion | null>(null);

  readonly activeOptions: { label: string; value: boolean | '' }[] = [
    { label: 'همه', value: '' },
    { label: 'فعال', value: true },
    { label: 'غیرفعال', value: false },
  ];

  private readonly search$ = new Subject<string>();

  private readonly subscriptions = new Subscription();

  ngOnInit(): void {
    this.subscriptions.add(
      this.search$.pipe(debounceTime(300)).subscribe((query) => {
        this.search.set(query);
        this.page.set(1);
        this.load();
      }),
    );

    this.load();
    this.loadOverlaps();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  load(): void {
    this.failed.set(false);

    this.subscriptions.add(
      this.promotions
        .list({
          query: this.search(),
          isActive: this.active(),
          page: this.page(),
          pageSize: this.pageSize,
        })
        .subscribe({
          next: (answer) => {
            this.rows.set(answer.items);
            this.total.set(answer.total);
          },
          error: () => {
            this.rows.set(null);
            this.failed.set(true);
          },
        }),
    );
  }

  /** A failed overlap read must not hide the list; it only hides the badge. */
  loadOverlaps(): void {
    this.promotions.overlaps().subscribe({
      next: (answer) => this.overlaps.set(answer),
      error: () => this.overlaps.set(null),
    });
  }

  onSearch(value: string): void {
    this.search$.next(value);
  }

  onActiveChange(isActive: boolean | ''): void {
    this.active.set(isActive);
    this.page.set(1);
    this.load();
  }

  retry(): void {
    this.load();
    this.loadOverlaps();
  }

  goTo(page: number): void {
    const target = Math.min(Math.max(1, page), this.pageCount());

    if (target === this.page()) {
      return;
    }

    this.page.set(target);
    this.load();
  }

  clearFilters(): void {
    this.search.set('');
    this.active.set('');
    this.page.set(1);
    this.load();
  }

  statusOf(promotion: PromotionListItem): PromotionStatus {
    return promotionStatus(promotion);
  }

  statusMeta(promotion: PromotionListItem) {
    return PROMOTION_STATUS_META[this.statusOf(promotion)];
  }

  valueLabel(promotion: PromotionListItem): string {
    return promotionValueLabel(promotion.kind, promotion.value);
  }

  scopeLabel(promotion: PromotionListItem): string {
    return promotion.appliesTo === 'all'
      ? 'همهٔ محصولات'
      : `${new Intl.NumberFormat('fa-IR').format(promotion.collectionCount)} کالکشن`;
  }

  /** The first few overlapping product names, for the banner's second line. */
  overlapNames(): string {
    return (this.overlaps()?.products ?? [])
      .slice(0, 3)
      .map((product) => product.name)
      .join('، ');
  }

  openCreate(): void {
    if (!this.canManage()) {
      return;
    }

    this.formSaving.set(false);
    this.editing.set(null);
    this.dialogOpen.set(true);
  }

  openEdit(item: PromotionListItem): void {
    if (!this.canManage()) {
      return;
    }

    this.promotions.get(item.id).subscribe({
      next: (promotion) => {
        this.formSaving.set(false);
        this.editing.set(promotion);
        this.dialogOpen.set(true);
      },
      error: () => {
        // The interceptor already reported it.
      },
    });
  }

  onSaved(promotion: Promotion): void {
    this.formSaving.set(false);
    this.dialogOpen.set(false);
    this.editing.set(null);
    this.toast.success(`تخفیف «${promotion.name}» ذخیره شد.`);

    if ((promotion.overlapCount ?? 0) > 0) {
      this.toast.warning(
        `${new Intl.NumberFormat('fa-IR').format(promotion.overlapCount ?? 0)} محصول زیر بیش از یک تخفیف فعال است.`,
      );
    }

    this.load();
    this.loadOverlaps();
  }

  closeDialog(): void {
    this.formSaving.set(false);
    this.dialogOpen.set(false);
    this.editing.set(null);
  }

  onFormSaving(saving: boolean): void {
    this.formSaving.set(saving);
  }

  onDialogEscape(): void {
    if (this.formSaving()) {
      return;
    }

    this.closeDialog();
  }

  onDialogVisibility(visible: boolean): void {
    if (!visible && this.formSaving()) {
      return;
    }

    this.dialogOpen.set(visible);

    if (!visible) {
      this.formSaving.set(false);
    }
  }

  async remove(item: PromotionListItem): Promise<void> {
    if (!this.canManage()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `تخفیف «${item.name}» حذف می‌شود. مطمئنی؟`,
      header: 'حذف تخفیف',
      acceptLabel: 'حذف',
      danger: true,
    });

    if (!confirmed || !this.canManage()) {
      return;
    }

    this.promotions.remove(item.id).subscribe({
      next: () => {
        this.toast.success('تخفیف حذف شد.');

        if (this.rows()?.length === 1 && this.page() > 1) {
          this.page.update((page) => page - 1);
        }

        this.load();
        this.loadOverlaps();
      },
      error: () => this.load(),
    });
  }
}
