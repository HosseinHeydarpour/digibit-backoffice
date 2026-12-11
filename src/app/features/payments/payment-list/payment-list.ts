import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { JalaliDatepicker } from '@shared/components/jalali-datepicker/jalali-datepicker';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import type { SelectOption } from '@shared/models';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { formatDigits, PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  of,
  switchMap,
  tap,
  type Observable,
} from 'rxjs';

import type { PaymentListItem, PaymentPage, PaymentStatus } from '../models/payment.model';
import { buildPaymentsCsv, downloadCsv } from '../payment-csv';
import {
  PAGE_SIZE_OPTIONS,
  dateRangeInvalid,
  firstRow as firstRowNumber,
  hasActiveFilters,
  isPageSize,
  pageWindow as buildPageWindow,
  stateEqual,
  stateFromParams,
  stateToQuery,
  stateToQueryParams,
  totalPages,
} from '../payment-paging';
import type { PageSize, PaymentListState } from '../payment-paging';
import {
  paymentStatusBadgeClass,
  paymentStatusLabel,
  paymentStatusOptions,
} from '../payment-status';
import { PaymentsService } from '../services/payments.service';

/** The four list outcomes, the same vocabulary every list page uses (BO-E07). */
type PaymentListOutcome = 'loading' | 'error' | 'empty' | 'data';

/** CSV export asks for the backend's maximum page size, page by page. */
const EXPORT_PAGE_SIZE = 100;

/**
 * Payments list — `/payments` (BO-102).
 *
 * One URL state object (`status`, `code`, `from`, `to`, `query`, `page`, `size`)
 * feeds one request and one shareable link. The filters, the paging and the CSV
 * export all read `stateToQuery`/`stateToQueryParams`, so the file and the
 * table cannot disagree about what "these rows" means.
 *
 * TRACE — `?status=Verified&code=-50&from=2026-11-01&page=2`:
 *   1. `stateFromParams` validates each key; the status stays PascalCase.
 *   2. `stateToQuery` turns the Jalali control's Gregorian day into inclusive
 *      UTC millis and drops an inverted range.
 *   3. `buildPaymentQuery` serialises it to the URL the backend expects.
 *   4. The table renders the server's `{ items, total }`; the CSV export loops
 *      the same query at 100 rows per page until it has every filtered row.
 */
@Component({
  selector: 'app-payment-list',
  imports: [
    PageHeader,
    RouterLink,
    FormsModule,
    ReactiveFormsModule,
    ButtonDirective,
    LoadingDirective,
    IconField,
    InputIcon,
    InputText,
    JalaliDatepicker,
    Select,
    TableModule,
    PersianDatePipe,
    PersianDigitsPipe,
    TomanPipe,
    ErrorState,
    EmptyState,
    LoadingBlock,
  ],
  templateUrl: './payment-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentList {
  private readonly paymentsService = inject(PaymentsService);

  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);

  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new BehaviorSubject<void>(undefined);

  private readonly state$ = new BehaviorSubject<PaymentListState>(
    stateFromParams(this.route.snapshot.queryParamMap),
  );

  readonly state = signal<PaymentListState>(this.state$.value);

  readonly queryControl = new FormControl(this.state().query, { nonNullable: true });

  readonly codeControl = new FormControl(this.state().code, { nonNullable: true });

  readonly fromControl = new FormControl<string | null>(this.state().from);

  readonly toControl = new FormControl<string | null>(this.state().to);

  readonly exporting = signal(false);

  readonly exportError = signal<string | null>(null);

  /** Declared before `page`: a throwing stub's error handler runs inside `page`. */
  readonly itemsError = signal<string | null>(null);

  readonly isFetching = signal(false);

  readonly page = toSignal<PaymentPage | null>(
    combineLatest([this.reload$, this.state$]).pipe(
      tap(() => {
        this.itemsError.set(null);
        this.isFetching.set(true);
      }),
      switchMap(([, state]) =>
        this.paymentsService.list(stateToQuery(state)).pipe(
          tap({
            next: () => {
              this.itemsError.set(null);
              this.isFetching.set(false);
            },
            error: () => {
              this.itemsError.set('دریافت تراکنش‌ها ناموفق بود');
              this.isFetching.set(false);
            },
          }),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: null },
  );

  readonly items = computed<readonly PaymentListItem[] | null>(() => this.page()?.items ?? null);

  /** `p-table` takes a mutable array; the signal stays readonly. */
  readonly tableRows = computed(() => [...(this.items() ?? [])]);

  readonly outcome = computed<PaymentListOutcome>(() => {
    if (this.itemsError()) {
      return 'error';
    }

    const items = this.items();

    if (items === null) {
      return 'loading';
    }

    return items.length === 0 ? 'empty' : 'data';
  });

  readonly total = computed(() => this.page()?.total ?? 0);

  readonly pages = computed(() => totalPages(this.total(), this.state().size));

  readonly firstRow = computed(() => firstRowNumber(this.state().page, this.state().size));

  readonly rangeStart = computed(() => (this.total() === 0 ? 0 : this.firstRow() + 1));

  readonly rangeEnd = computed(() =>
    this.total() === 0 ? 0 : Math.min(this.firstRow() + this.state().size, this.total()),
  );

  readonly pageWindow = computed(() => buildPageWindow(this.state().page, this.pages()));

  readonly hasFilters = computed(() => hasActiveFilters(this.state()));

  readonly dateError = computed(() =>
    dateRangeInvalid(this.state()) ? 'تاریخ پایان نمی‌تواند قبل از شروع باشد.' : null,
  );

  /** Invalid code text is kept in the control only; it never enters the URL. */
  readonly codeError = signal<string | null>(null);

  get pageSizeSelectOptions(): SelectOption<PageSize>[] {
    return PAGE_SIZE_OPTIONS.map((size) => ({ label: formatDigits(size), value: size }));
  }

  get statusSelectOptions(): SelectOption<PaymentStatus | ''>[] {
    return paymentStatusOptions();
  }

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = stateFromParams(params);

      if (!stateEqual(next, this.state())) {
        this.state.set(next);
        this.state$.next(next);
        this.syncControls(next);
      }
    });

    this.queryControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.applyState({ ...this.state(), query: value }));

    this.codeControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        const code = value.trim();

        if (code !== '' && !/^-?\d+$/.test(code)) {
          this.codeError.set('کد درگاه باید عدد باشد؛ منفی هم مجاز است.');
          return;
        }

        this.codeError.set(null);
        this.applyState({ ...this.state(), code });
      });

    this.fromControl.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.applyState({ ...this.state(), from: value }));

    this.toControl.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.applyState({ ...this.state(), to: value }));
  }

  onStatusFilter(value: PaymentStatus | ''): void {
    this.applyState({ ...this.state(), status: value });
  }

  onPageSizeChange(size: number): void {
    if (!isPageSize(size) || size === this.state().size) {
      return;
    }

    this.applyState({ ...this.state(), page: 1, size });
  }

  goToPage(page: number): void {
    const next = Math.min(Math.max(1, page), this.pages());

    if (next !== this.state().page) {
      this.applyState({ ...this.state(), page: next });
    }
  }

  clearFilters(): void {
    this.applyState({
      ...this.state(),
      status: '',
      code: '',
      from: null,
      to: null,
      query: '',
      page: 1,
    });
  }

  retry(): void {
    this.reload$.next();
  }

  /**
   * Export EVERY filtered row, not just the visible page.
   *
   * The endpoint caps `pageSize` at 100, so the export walks pages with the same
   * builder the table uses. It stops when the collected rows reach the server's
   * `total` or a page comes back empty, so a shrinking result set cannot loop.
   */
  exportCsv(): void {
    if (this.exporting()) {
      return;
    }

    this.exporting.set(true);
    this.exportError.set(null);

    this.fetchAll(stateToQuery(this.state()), 1, []).subscribe({
      next: (rows) => {
        this.exporting.set(false);
        downloadCsv(
          buildPaymentsCsv(rows),
          `payments-${new Date().toISOString().slice(0, 10)}.csv`,
        );
      },
      error: () => {
        this.exporting.set(false);
        this.exportError.set('خروجی CSV ناموفق بود؛ دوباره تلاش کن.');
      },
    });
  }

  statusLabel(status: PaymentStatus): string {
    return paymentStatusLabel(status);
  }

  statusBadgeClass(status: PaymentStatus): string {
    return paymentStatusBadgeClass(status);
  }

  openPayment(id: string): void {
    void this.router.navigate(['/payments', id]);
  }

  private fetchAll(
    query: ReturnType<typeof stateToQuery>,
    page: number,
    collected: readonly PaymentListItem[],
  ): Observable<readonly PaymentListItem[]> {
    return this.paymentsService.list({ ...query, page, pageSize: EXPORT_PAGE_SIZE }).pipe(
      switchMap((answer) => {
        const rows = [...collected, ...answer.items];
        const complete =
          answer.items.length === 0 ||
          rows.length >= answer.total ||
          page * EXPORT_PAGE_SIZE >= answer.total;

        return complete ? of(rows) : this.fetchAll(query, page + 1, rows);
      }),
    );
  }

  private syncControls(state: PaymentListState): void {
    if (this.queryControl.value !== state.query) {
      this.queryControl.setValue(state.query, { emitEvent: false });
    }

    if (this.codeControl.value !== state.code) {
      this.codeControl.setValue(state.code, { emitEvent: false });
      this.codeError.set(null);
    }

    if (this.fromControl.value !== state.from) {
      this.fromControl.setValue(state.from, { emitEvent: false });
    }

    if (this.toControl.value !== state.to) {
      this.toControl.setValue(state.to, { emitEvent: false });
    }
  }

  private applyState(next: PaymentListState): void {
    if (stateEqual(next, this.state())) {
      return;
    }

    this.state.set(next);
    this.state$.next(next);

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: stateToQueryParams(next),
      queryParamsHandling: '',
      replaceUrl: true,
    });
  }
}
