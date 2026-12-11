import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { JalaliDatepicker } from '@shared/components/jalali-datepicker/jalali-datepicker';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { Textarea } from 'primeng/textarea';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import type { RefundQueueItem } from '../models/payment.model';
import { buildRefundQueueCsv, downloadCsv } from '../payment-csv';
import { PaymentsService } from '../services/payments.service';

/** Local-day bounds for the queue's verifiedAt range. */
function startOfDay(date: string): number {
  return new Date(`${date}T00:00:00`).getTime();
}

function endOfDay(date: string): number {
  return new Date(`${date}T23:59:59.999`).getTime();
}

/**
 * Refund queue — `/payments/refunds` (BO-105).
 *
 * The endpoint answers every `RefundPending` payment; the queue filters that
 * set in memory (text + verifiedAt range) because the API has no query on this
 * route. Finance confirms the actual bank transfer with a mandatory reference;
 * the payment's status, not the form, decides whether the row may be confirmed,
 * and a second confirmation answers 409.
 *
 * The queue is deliberately NOT a plain status edit: a refunded payment must
 * carry the reference of the money that really moved.
 */
@Component({
  selector: 'app-refund-queue',
  imports: [
    PageHeader,
    RouterLink,
    ReactiveFormsModule,
    ButtonDirective,
    LoadingDirective,
    Dialog,
    IconField,
    InputIcon,
    InputText,
    JalaliDatepicker,
    TableModule,
    Textarea,
    PersianDatePipe,
    PersianDigitsPipe,
    TomanPipe,
    ErrorState,
    EmptyState,
    LoadingBlock,
  ],
  templateUrl: './refund-queue.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefundQueue {
  private readonly paymentsService = inject(PaymentsService);

  private readonly toast = inject(ToastService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly destroyRef = inject(DestroyRef);

  readonly rows = signal<readonly RefundQueueItem[] | null>(null);

  readonly failed = signal(false);

  readonly query = signal('');

  readonly from = signal<string | null>(null);

  readonly to = signal<string | null>(null);

  readonly queryControl = new FormControl('', { nonNullable: true });

  readonly fromControl = new FormControl<string | null>(null);

  readonly toControl = new FormControl<string | null>(null);

  readonly dialogItem = signal<RefundQueueItem | null>(null);

  readonly submitting = signal(false);

  readonly formError = signal<string | null>(null);

  readonly form = new FormGroup({
    reference: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    note: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
  });

  readonly canManage = computed(() => this.permissions().includes('payments.manage'));

  readonly dateError = computed(() =>
    this.from() !== null && this.to() !== null && this.to()! < this.from()!
      ? 'تاریخ پایان نمی‌تواند قبل از شروع باشد.'
      : null,
  );

  readonly filtered = computed<readonly RefundQueueItem[]>(() => {
    const rows = this.rows() ?? [];
    const needle = this.query().trim().toLowerCase();
    const from = this.dateError() || this.from() === null ? null : startOfDay(this.from()!);
    const to = this.dateError() || this.to() === null ? null : endOfDay(this.to()!);

    return rows.filter((row) => {
      const text =
        `${row.orderCode} ${row.authority} ${row.referenceId ?? ''} ${row.lastError ?? ''}`.toLowerCase();

      if (needle !== '' && !text.includes(needle)) {
        return false;
      }

      if (from !== null && (row.verifiedAt === null || row.verifiedAt < from)) {
        return false;
      }

      return to === null || (row.verifiedAt !== null && row.verifiedAt <= to);
    });
  });

  readonly hasFilters = computed(
    () => this.query().trim() !== '' || this.from() !== null || this.to() !== null,
  );

  readonly isFilteredEmpty = computed(
    () => this.rows() !== null && this.rows()!.length > 0 && this.filtered().length === 0,
  );

  /** `p-table` takes a mutable array; the signal stays readonly. */
  readonly tableRows = computed(() => [...this.filtered()]);

  readonly exporting = signal(false);

  constructor() {
    this.load();

    this.queryControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.query.set(value));

    this.fromControl.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.from.set(value));

    this.toControl.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.to.set(value));
  }

  load(): void {
    this.rows.set(null);
    this.failed.set(false);

    this.paymentsService
      .refunds()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => this.rows.set(rows),
        error: () => this.failed.set(true),
      });
  }

  retry(): void {
    this.load();
  }

  clearFilters(): void {
    this.queryControl.setValue('', { emitEvent: false });
    this.fromControl.setValue(null, { emitEvent: false });
    this.toControl.setValue(null, { emitEvent: false });
    this.query.set('');
    this.from.set(null);
    this.to.set(null);
  }

  openConfirm(item: RefundQueueItem): void {
    if (!this.canManage()) {
      return;
    }

    this.form.reset({ reference: '', note: '' });
    this.formError.set(null);
    this.dialogItem.set(item);
  }

  onDialogVisibility(open: boolean): void {
    if (!open && !this.submitting()) {
      this.dialogItem.set(null);
    }
  }

  confirm(): void {
    const item = this.dialogItem();

    if (!item || !this.canManage() || this.submitting()) {
      return;
    }

    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.formError.set('شمارهٔ پیگیری واریز الزامی است.');
      return;
    }

    const raw = this.form.getRawValue();

    this.submitting.set(true);
    this.formError.set(null);

    this.paymentsService
      .completeRefund(item.id, {
        reference: raw.reference.trim(),
        ...(raw.note.trim() === '' ? {} : { note: raw.note.trim() }),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.submitting.set(false);
          this.dialogItem.set(null);
          this.toast.success(result.message || 'عودت تایید شد.');
          this.load();
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.formError.set(
            error instanceof ApiError && error.message
              ? error.message
              : 'تایید واریز ناموفق بود؛ اطلاعات حفظ شد.',
          );
        },
      });
  }

  exportCsv(): void {
    if (this.exporting()) {
      return;
    }

    this.exporting.set(true);
    downloadCsv(
      buildRefundQueueCsv(this.filtered()),
      `refund-queue-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    this.exporting.set(false);
  }
}
