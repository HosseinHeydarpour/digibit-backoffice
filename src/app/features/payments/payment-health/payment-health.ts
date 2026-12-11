import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { formatDigits, PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';

import type { PaymentHealth } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

/** The worker's own cycle is two minutes; a quiet health page polls once a minute. */
const POLL_MS = 60_000;

/**
 * Gateway health and reconciliation — `/payments/health` (BO-106).
 *
 * Counts come from one endpoint and answer "is money stuck?":
 * Pending older than 2 minutes (the worker's next window), older than 30
 * minutes (the expiry edge), the manual refund queue, and amount mismatches.
 *
 * Polling is deliberately light and STOPS in a hidden tab: a background tab
 * asking a database endpoint every minute is load with nobody reading it.
 */
@Component({
  selector: 'app-payment-health',
  imports: [
    PageHeader,
    RouterLink,
    StatCard,
    ButtonDirective,
    LoadingDirective,
    PersianDatePipe,
    PersianDigitsPipe,
    ErrorState,
    LoadingBlock,
  ],
  templateUrl: './payment-health.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentHealthPage {
  private readonly paymentsService = inject(PaymentsService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly router = inject(Router);

  private readonly destroyRef = inject(DestroyRef);

  readonly health = signal<PaymentHealth | null>(null);

  readonly failed = signal(false);

  readonly reconciling = signal(false);

  /** The last manual run's answer, so the page can show what changed. */
  readonly lastRun = signal<{ reconciled: number; unverified: number } | null>(null);

  readonly canManage = computed(() => this.permissions().includes('payments.manage'));

  readonly issues = computed(() => {
    const health = this.health();

    if (!health) {
      return 0;
    }

    return health.pending2m + health.pending30m + health.refundPending + health.mismatches;
  });

  /** Counts as Persian digit strings, ready for the stat card. */
  readonly pending2m = computed(() => formatDigits(this.health()?.pending2m ?? 0));

  readonly pending30m = computed(() => formatDigits(this.health()?.pending30m ?? 0));

  readonly refundPending = computed(() => formatDigits(this.health()?.refundPending ?? 0));

  readonly mismatches = computed(() => formatDigits(this.health()?.mismatches ?? 0));

  private readonly visibilityListener = (): void => {
    this.poll();
  };

  constructor() {
    this.load();

    const timer = setInterval(() => this.poll(), POLL_MS);

    document.addEventListener('visibilitychange', this.visibilityListener);

    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', this.visibilityListener);
    });
  }

  /** One poll, skipped while the tab is hidden; the listener catches the return. */
  poll(): void {
    if (document.visibilityState === 'visible') {
      this.load();
    }
  }

  load(): void {
    this.failed.set(false);

    this.paymentsService.health().subscribe({
      next: (health) => {
        this.health.set(health);
        this.failed.set(false);
      },
      error: () => {
        // Keep the last good numbers on a failed poll; only the first load
        // has no data to show and therefore takes the error branch.
        this.failed.set(true);
      },
    });
  }

  retry(): void {
    this.load();
  }

  openPending(): void {
    void this.router.navigate(['/payments'], { queryParams: { status: 'Pending' } });
  }

  openRefunds(): void {
    void this.router.navigate(['/payments/refunds']);
  }

  openMismatches(): void {
    void this.router.navigate(['/payments'], { queryParams: { code: '-50' } });
  }

  /** A manual run is a sensitive action: confirm, then show what it changed. */
  async reconcile(): Promise<void> {
    if (!this.canManage() || this.reconciling()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      header: 'اجرای دستی تطبیق',
      message:
        'کارگر تطبیق همین حالا برای پرداخت‌های در انتظار inquiry می‌زند و پرداخت‌های تاییدنشده را جارو می‌کند. ادامه می‌دهی؟',
      acceptLabel: 'اجرا کن',
    });

    if (!confirmed) {
      return;
    }

    this.reconciling.set(true);

    this.paymentsService.reconcile().subscribe({
      next: (result) => {
        this.reconciling.set(false);
        this.lastRun.set(result);
        this.toast.success(
          `تطبیق انجام شد: ${formatDigits(result.reconciled)} پرداخت بررسی و ${formatDigits(result.unverified)} مورد تاییدنشده جارو شد.`,
        );
        this.load();
      },
      // The error interceptor already reported the reason; only release the button.
      error: () => this.reconciling.set(false),
    });
  }
}
