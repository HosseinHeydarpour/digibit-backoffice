import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { OrderStatus, PaymentStatus } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { formatPersianDate, PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import { paymentErrorCopy } from '@shared/utils/payment-error-copy';
import { paymentStatusBadgeClass, paymentStatusLabel } from '@shared/utils/payment-status';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';

import type { Order } from '../models/order.model';
import { OrderInvoice } from '../order-invoice/order-invoice';
import {
  CANCELLABLE,
  CANCEL_REASONS,
  ORDER_TRANSITIONS,
  orderStatusBadgeClass,
  orderStatusLabel,
} from '../order-status';
import { OrderTimeline } from '../order-timeline/order-timeline';
import { OrdersService } from '../services/orders.service';

import type { OrderDetailResult } from './order-detail.resolver';

/**
 * Order detail page — `/orders/:id` (BO-H01 tc 10's destination).
 *
 * The resolver hands the page a COMPLETE order, so the first paint is already
 * the data — no empty cards filling in later. Three states, one wrapper input:
 * `{ order }` renders the cards, `{ error }` renders the retry block, and a 404
 * never reaches this component at all (the resolver redirects to `/404`).
 *
 * This is the read-only core BO-H03 extends: BO-H04 adds the status-change
 * action, BO-H05 replaces the plain history list with the timeline component,
 * BO-H06 adds the invoice button. Nothing here pretends those exist.
 *
 * TRACE — retry after the server was down:
 *   1. The resolver returned `{ error }`; the retry block is on screen.
 *   2. «تلاش دوباره» calls `reload()` → `navigateByUrl(router.url,
 *      { onSameUrlNavigation: 'reload' })`.
 *   3. The route's `runGuardsAndResolvers: 'always'` re-runs the resolver; a
 *      200 swaps the input to `{ order }` and the cards appear.
 */
@Component({
  selector: 'app-order-detail',
  imports: [
    AssetUrlPipe,
    PageHeader,
    RouterLink,
    ReactiveFormsModule,
    OrderTimeline,
    OrderInvoice,
    PersianDatePipe,
    PersianDigitsPipe,
    TomanPipe,
    ErrorState,
    ButtonDirective,
    LoadingDirective,
    Dialog,
    InputText,
    Select,
    Textarea,
  ],
  templateUrl: './order-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetail {
  private readonly router = inject(Router);

  private readonly ordersService = inject(OrdersService);

  private readonly toast = inject(ToastService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly destroyRef = inject(DestroyRef);

  /** Bound by `withComponentInputBinding()` from `resolve: { detail: … }`. */
  readonly detail = input<OrderDetailResult | null>(null);

  /** The order after a successful mutation; the resolver stays the baseline. */
  private readonly liveOrder = signal<Order | null>(null);

  /** The loaded order, or null when the resolver failed. */
  readonly order = computed<Order | null>(() => {
    const live = this.liveOrder();

    if (live) {
      return live;
    }

    const result = this.detail();

    return result && 'order' in result ? result.order : null;
  });

  /** The next statuses the graph allows; empty for terminal orders. */
  readonly nextStatuses = computed(() => {
    const order = this.order();

    return order === null ? [] : ORDER_TRANSITIONS[order.status];
  });

  readonly canCancel = computed(() => {
    const order = this.order();

    return order !== null && CANCELLABLE.includes(order.status);
  });

  /** An unpaid order is marked paid by the gateway or by this manual action. */
  readonly canRegisterManualPayment = computed(() => this.order()?.status === 'pending');

  /** Refund is a finance action: `payments.refund` AND a Verified payment. */
  readonly canRefund = computed(
    () =>
      this.permissions().includes('payments.refund') && this.order()?.payment.status === 'Verified',
  );

  /**
   * Which path this request will take. The backend decides from the payment's
   * timestamp; the dialog merely explains that decision, so there is no path
   * parameter and no select that would be a dead control (BO-104 tc 5/6).
   */
  readonly refundPath = computed<'reverse' | 'manual' | null>(() => {
    const payment = this.order()?.payment;

    if (payment?.status !== 'Verified' || payment.paidAt === null) {
      return null;
    }

    return Date.now() - payment.paidAt <= 30 * 60 * 1000 ? 'reverse' : 'manual';
  });

  readonly paymentError = computed(() =>
    paymentErrorCopy(this.order()?.payment.gatewayCode ?? null),
  );

  readonly statusDialog = signal(false);

  readonly manualPaymentDialog = signal(false);

  readonly cancelDialog = signal(false);

  readonly invoiceOpen = signal(false);

  readonly refundDialog = signal(false);

  readonly refunding = signal(false);

  readonly refundError = signal<string | null>(null);

  /** The server's message after a request that parked in the manual queue. */
  readonly refundNotice = signal<string | null>(null);

  readonly saving = signal(false);

  readonly actionError = signal<string | null>(null);

  readonly statusTarget = new FormControl<OrderStatus | null>(null);

  /**
   * A `FormControl.value` is not a signal. A `computed` that reads it directly
   * has no dependency to invalidate, so it caches the value from its first read
   * forever — which is why the tracking field did not appear after choosing
   * «ارسال شده». Mirror the control into a signal and compute from that.
   */
  private readonly statusTargetValue = toSignal(this.statusTarget.valueChanges, {
    initialValue: this.statusTarget.value,
  });

  readonly statusTrackingCode = new FormControl('', { nonNullable: true });

  readonly statusNote = new FormControl('', { nonNullable: true });

  readonly manualReference = new FormControl('', { nonNullable: true });

  readonly manualNote = new FormControl('', { nonNullable: true });

  readonly cancelReason = new FormControl('', { nonNullable: true });

  private readonly cancelReasonValue = toSignal(this.cancelReason.valueChanges, {
    initialValue: this.cancelReason.value,
  });

  readonly cancelOther = new FormControl('', { nonNullable: true });

  get cancelReasons(): string[] {
    return [...CANCEL_REASONS];
  }

  readonly needsCancelText = computed(() => this.cancelReasonValue() === 'سایر');

  /** Ticks the payment countdown; a minute past the deadline is enough. */
  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  readonly statusNeedsNote = computed(() => this.statusTargetValue() === 'returned');

  /** The server refuses a shipped transition without the postal number. */
  readonly statusNeedsTracking = computed(() => this.statusTargetValue() === 'shipped');

  /** The payment deadline in words; recomputed on every tick of `now`. */
  readonly paymentDeadline = computed<string | null>(() => {
    const order = this.order();
    const expiresAt = order?.paymentExpiresAt ?? null;

    if (expiresAt === null) {
      return null;
    }

    if (order?.status !== 'pending') {
      return null;
    }

    const remaining = expiresAt - this.now();

    if (remaining <= 0) {
      return 'مهلت پرداخت تمام شده؛ سفارش به‌زودی خودکار لغو می‌شود.';
    }

    const minutes = Math.ceil(remaining / 60_000);

    return minutes < 60
      ? `${minutes} دقیقه تا انقضای پرداخت`
      : `${Math.ceil(minutes / 60)} ساعت تا انقضای پرداخت`;
  });

  /** Ticks the countdown every 30s; cleared with the component. */
  private readonly now = signal(Date.now());

  /** The postal consignment number, kept apart from the payment reference. */
  readonly postalTrackingCode = computed(() => this.order()?.trackingCode ?? null);

  /** The sentence the error block prints when the resolver could not load. */
  readonly loadError = computed<string | null>(() => {
    const result = this.detail();

    return result && 'error' in result ? result.error : null;
  });

  /** «ثبت‌شده در ۱ مهر ۱۴۰۴» under the heading; absent while the load failed. */
  readonly pageDescription = computed<string | undefined>(() => {
    const order = this.order();

    return order ? `ثبت‌شده در ${formatPersianDate(order.createdAt, 'long')}` : undefined;
  });

  readonly statusOptions = computed(() =>
    this.nextStatuses().map((status) => ({ label: orderStatusLabel(status), value: status })),
  );

  statusLabel(status: OrderStatus): string {
    return orderStatusLabel(status);
  }

  paymentLabel(status: PaymentStatus): string {
    return paymentStatusLabel(status);
  }

  paymentBadgeClass(status: PaymentStatus): string {
    return paymentStatusBadgeClass(status);
  }

  /** Copy the order code; a blocked or missing clipboard stays quiet. */
  copyCode(code: string): void {
    const clipboard = navigator.clipboard;

    if (!clipboard?.writeText) {
      return;
    }

    void clipboard.writeText(code).then(
      () => this.toast.success('کد سفارش کپی شد.'),
      () => undefined,
    );
  }

  statusBadgeClass(status: OrderStatus): string {
    return orderStatusBadgeClass(status);
  }

  openStatusDialog(): void {
    this.actionError.set(null);
    this.statusTarget.setValue(this.nextStatuses()[0] ?? null);
    this.statusTrackingCode.setValue('');
    this.statusNote.setValue('');
    this.statusDialog.set(true);
  }

  onStatusDialogVisibility(open: boolean): void {
    if (!open) {
      this.statusDialog.set(false);
    }
  }

  /**
   * Applies the chosen transition (BO-H04).
   *
   * The dialog itself is the confirmation: it names the current and next status,
   * and the submit button is the only way forward. A `returned` transition
   * without a note is refused here AND by the server, because "why was it sent
   * back" is the whole point of the entry.
   */
  applyStatus(): void {
    const order = this.order();
    const target = this.statusTarget.value;

    if (!order || target === null || this.saving()) {
      return;
    }

    if (!this.nextStatuses().includes(target)) {
      this.actionError.set('این گذار وضعیت مجاز نیست.');
      return;
    }

    if (target === 'returned' && this.statusNote.value.trim() === '') {
      this.actionError.set('برای مرجوعی، دلیل را بنویس.');
      return;
    }

    const trackingCode = this.statusTrackingCode.value.trim();

    if (target === 'shipped' && trackingCode === '') {
      this.actionError.set('برای ارسال، کد رهگیری پستی را وارد کن.');
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.ordersService
      .changeStatus(order.id, {
        status: target,
        note: this.statusNote.value.trim() || undefined,
        trackingCode: target === 'shipped' ? trackingCode : undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.liveOrder.set(updated);
          this.statusDialog.set(false);
          this.toast.success('وضعیت سفارش به‌روز شد.');
        },
        error: () => {
          this.saving.set(false);
          this.actionError.set('تغییر وضعیت ناموفق بود؛ وضعیت فعلی حفظ شد.');
        },
      });
  }

  openManualPayment(): void {
    this.actionError.set(null);
    this.manualReference.setValue('');
    this.manualNote.setValue('');
    this.manualPaymentDialog.set(true);
  }

  onManualPaymentVisibility(open: boolean): void {
    if (!open) {
      this.manualPaymentDialog.set(false);
    }
  }

  /**
   * Records an offline payment. The reference is mandatory because it is the
   * payment card's tracking code and the refund flow's proof of payment.
   */
  confirmManualPayment(): void {
    const order = this.order();
    const reference = this.manualReference.value.trim();

    if (!order || reference === '' || this.saving()) {
      this.actionError.set('شماره پیگیری پرداخت را وارد کن.');
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.ordersService
      .registerManualPayment(order.id, {
        reference,
        note: this.manualNote.value.trim() || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.liveOrder.set(updated);
          this.manualPaymentDialog.set(false);
          this.toast.success('پرداخت دستی ثبت شد.');
        },
        error: () => {
          this.saving.set(false);
          this.actionError.set('ثبت پرداخت دستی ناموفق بود.');
        },
      });
  }

  openCancelDialog(): void {
    this.actionError.set(null);
    this.cancelReason.setValue('');
    this.cancelOther.setValue('');
    this.cancelDialog.set(true);
  }

  onCancelDialogVisibility(open: boolean): void {
    if (!open) {
      this.cancelDialog.set(false);
    }
  }

  /** Cancels with a mandatory reason (BO-H07); shipped/delivered never get here. */
  confirmCancel(): void {
    const order = this.order();
    const reason =
      this.cancelReason.value === 'سایر'
        ? this.cancelOther.value.trim()
        : this.cancelReason.value.trim();

    if (!order || reason === '' || this.saving()) {
      this.actionError.set('دلیل لغو را انتخاب یا بنویس.');
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.ordersService
      .cancel(order.id, { reason })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.liveOrder.set(updated);
          this.cancelDialog.set(false);
          this.toast.success('سفارش لغو شد.');
        },
        error: () => {
          this.saving.set(false);
          this.actionError.set('لغو سفارش ناموفق بود.');
        },
      });
  }

  openInvoice(): void {
    this.invoiceOpen.set(true);
  }

  onInvoiceVisibility(open: boolean): void {
    this.invoiceOpen.set(open);
  }

  printInvoice(): void {
    window.print();
  }

  openRefundDialog(): void {
    if (!this.canRefund()) {
      return;
    }

    this.refundError.set(null);
    this.refundNotice.set(null);
    this.refundDialog.set(true);
  }

  onRefundDialogVisibility(open: boolean): void {
    if (!open && !this.refunding()) {
      this.refundDialog.set(false);
    }
  }

  /**
   * Requests the refund (BO-104).
   *
   * The confirmation dialog names the order and amount; the button's own guard
   * plus `refunding` make a double click one request. A `RefundPending` answer
   * is a success of the request, not of the money: the notice names the manual
   * queue and the link to it, and the order is re-read so the card shows the
   * server's state instead of an optimistic guess.
   */
  confirmRefund(): void {
    const order = this.order();

    if (!order || !this.canRefund() || this.refunding()) {
      return;
    }

    this.refunding.set(true);
    this.refundError.set(null);

    this.ordersService
      .requestRefund(order.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.refunding.set(false);
          this.refundDialog.set(false);

          if (result.status === 'Refunded') {
            this.toast.success(result.message || 'پرداخت عودت شد.');
            this.refreshOrder();
            return;
          }

          this.refundNotice.set(result.message || 'درخواست به صف عودت دستی رفت.');
          this.toast.warning(result.message || 'درخواست به صف عودت دستی رفت.');
          this.refreshOrder();
        },
        error: (error: unknown) => {
          this.refunding.set(false);
          this.refundError.set(
            error instanceof ApiError && error.message
              ? error.message
              : 'درخواست عودت ناموفق بود؛ وضعیت تغییر نکرد.',
          );
        },
      });
  }

  /** Re-read the order after a refund so history and status are the server's. */
  private refreshOrder(): void {
    const order = this.order();

    if (!order) {
      return;
    }

    this.ordersService
      .get(order.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => this.liveOrder.set(updated),
        error: () => undefined,
      });
  }

  /**
   * Retry: re-run the resolver on the SAME url. Both halves are required —
   * `onSameUrlNavigation: 'reload'` here and `runGuardsAndResolvers: 'always'`
   * on the route — or the router replays the cached `{ error }` forever.
   */
  reload(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }
}
