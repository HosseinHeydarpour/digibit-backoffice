import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '@core/services/toast';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ORDER_STATUS_META, orderStatusFromApi } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import { ButtonDirective } from 'primeng/button';

import type { PaymentDetail } from '../models/payment.model';
import { feePayerLabel, paymentErrorCopy } from '../payment-error-copy';
import { paymentStatusBadgeClass, paymentStatusLabel } from '../payment-status';

import type { PaymentDetailResult } from './payment-detail.resolver';

/** The order states the payment screens can see, including the refund ones. */
export function orderStatusLabel(value: string): string {
  if (value === 'RefundPending') {
    return 'در انتظار عودت';
  }

  if (value === 'Refunded') {
    return 'عودت‌شده';
  }

  return ORDER_STATUS_META[orderStatusFromApi(value)]?.label ?? value;
}

/**
 * Payment detail — `/payments/:id` (BO-103).
 *
 * The resolver hands the page a COMPLETE record, so the first paint is the
 * data. Three states, one wrapper input: `{ payment }` renders the cards,
 * `{ error }` renders the retry block, and a 404 never reaches this component
 * (the resolver redirects to `/404`).
 *
 * Security: the card is the server's MASK, `cardHash` is deliberately not
 * rendered, and every gateway sentence goes through Angular interpolation —
 * never `innerHTML` — so a `<script>` in `gatewayMessage` is text.
 */
@Component({
  selector: 'app-payment-detail',
  imports: [
    PageHeader,
    RouterLink,
    PersianDatePipe,
    PersianDigitsPipe,
    TomanPipe,
    ErrorState,
    ButtonDirective,
  ],
  templateUrl: './payment-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentDetailPage {
  private readonly router = inject(Router);

  private readonly toast = inject(ToastService);

  /** Bound by `withComponentInputBinding()` from `resolve: { detail: … }`. */
  readonly detail = input<PaymentDetailResult | null>(null);

  readonly payment = computed<PaymentDetail | null>(() => {
    const result = this.detail();

    return result && 'payment' in result ? result.payment : null;
  });

  readonly loadError = computed<string | null>(() => {
    const result = this.detail();

    return result && 'error' in result ? result.error : null;
  });

  /** The gateway code's Persian explanation; `null` when the row has no code. */
  readonly errorCopy = computed(() => paymentErrorCopy(this.payment()?.gatewayCode ?? null));

  readonly feePayer = computed(() => feePayerLabel(this.payment()?.feeType ?? null));

  readonly orderStatus = computed(() => orderStatusLabel(this.payment()?.orderStatus ?? ''));

  readonly isRefundPending = computed(() => this.payment()?.status === 'RefundPending');

  readonly isPending = computed(() => this.payment()?.status === 'Pending');

  readonly statusLabel = paymentStatusLabel;

  readonly statusBadgeClass = paymentStatusBadgeClass;

  /**
   * Copy the bank reference (BO-103 tc 6/7).
   *
   * `navigator.clipboard` needs a secure context and can be blocked; the
   * fallback uses a temporary textarea and `execCommand('copy')`. A failed copy
   * is quiet: a convenience action must not claim success it did not have.
   */
  copyReference(reference: string): void {
    const clipboard = navigator.clipboard;

    if (clipboard?.writeText) {
      void clipboard.writeText(reference).then(
        () => this.toast.success('شمارهٔ ارجاع کپی شد.'),
        () => this.copyFallback(reference),
      );
      return;
    }

    this.copyFallback(reference);
  }

  /** «تلاش دوباره» — both halves of the retry contract live in the route. */
  reload(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  private copyFallback(value: string): void {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();

    let copied: boolean;

    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }

    area.remove();

    if (copied) {
      this.toast.success('شمارهٔ ارجاع کپی شد.');
    }
  }
}
