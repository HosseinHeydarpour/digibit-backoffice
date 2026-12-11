import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { PaymentListItem, PaymentPage, PaymentQuery } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

import { PaymentList } from './payment-list';

const PAYMENT: PaymentListItem = {
  id: 'p-1',
  orderId: 'o-1',
  orderCode: 'DB-140512-0042',
  authority: 'A0000000000000000000000000000wwOGYpd',
  amount: 1_250_000,
  gatewayAmountRial: 12_500_000,
  status: 'Verified',
  referenceId: '201',
  gatewayCode: 100,
  cardPan: '502229******5995',
  fee: 1000,
  feeType: 'Merchant',
  attempts: 2,
  createdAt: 1_766_000_000_000,
  verifiedAt: 1_766_000_060_000,
  lastCheckedAt: null,
  lastError: null,
};

const PAYMENT_2: PaymentListItem = {
  ...PAYMENT,
  id: 'p-2',
  orderId: 'o-2',
  orderCode: 'DB-140512-0043',
  authority: 'A0000000000000000000000000000second',
  amount: 800_000,
  gatewayAmountRial: 8_000_000,
  status: 'Failed',
  referenceId: null,
  gatewayCode: -50,
  attempts: 1,
  createdAt: 1_765_000_000_000,
  verifiedAt: null,
};

class PaymentsServiceStub {
  rows: readonly PaymentListItem[] = [PAYMENT, PAYMENT_2];

  total = 2;

  failWith: string | null = null;

  hang = false;

  /** When set, `list()` answers by page number (for the CSV walk). */
  pages: Readonly<Record<number, readonly PaymentListItem[]>> | null = null;

  calls: PaymentQuery[] = [];

  list(query: PaymentQuery = {}): Observable<PaymentPage> {
    this.calls.push(query);

    if (this.hang) {
      return NEVER;
    }

    if (this.failWith !== null) {
      return throwError(() => new Error(this.failWith ?? 'request failed'));
    }

    const page = query.page ?? 1;

    if (this.pages) {
      return of({
        items: [...(this.pages[page] ?? [])],
        total: this.total,
        page,
        pageSize: query.pageSize ?? 20,
      });
    }

    return of({ items: [...this.rows], total: this.total, page, pageSize: query.pageSize ?? 20 });
  }
}

async function settle(fixture: ComponentFixture<PaymentList>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('PaymentList (BO-102)', () => {
  let fixture: ComponentFixture<PaymentList>;
  let component: PaymentList;
  let service: PaymentsServiceStub;
  let router: Router;

  beforeEach(async () => {
    service = new PaymentsServiceStub();

    await TestBed.configureTestingModule({
      imports: [PaymentList],
      providers: [
        { provide: PaymentsService, useValue: service },
        provideRouter([{ path: '**', children: [] }]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  async function mount(query: Record<string, string> = {}): Promise<void> {
    if (Object.keys(query).length > 0) {
      await router.navigate(['/payments'], { queryParams: query });
    }

    fixture = TestBed.createComponent(PaymentList);
    component = fixture.componentInstance;
    await settle(fixture);
  }

  it('renders the table with Persian headers, amounts and status labels', async () => {
    await mount();

    const headers = Array.from(
      fixture.nativeElement.querySelectorAll('thead th') as NodeListOf<HTMLElement>,
    ).map((th) => th.textContent.trim());

    expect(headers).toContain('کد سفارش');
    expect(headers).toContain('مبلغ (تومان)');
    expect(headers).toContain('وضعیت');

    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('DB-140512-0042');
    expect(rows[0].textContent).toContain('تاییدشده');
    expect(rows[1].textContent).toContain('ناموفق');
    expect(fixture.nativeElement.textContent).not.toContain('Verified');
  });

  it('renders the empty state when there is no transaction at all', async () => {
    service.rows = [];
    service.total = 0;
    await mount();

    expect(fixture.nativeElement.textContent).toContain('هنوز تراکنشی ثبت نشده');
  });

  it('renders a different empty state when filters are active and clears them', async () => {
    service.rows = [];
    service.total = 0;
    await mount({ status: 'Pending' });

    expect(fixture.nativeElement.textContent).toContain('تراکنشی با این فیلترها پیدا نشد');

    component.clearFilters();
    await settle(fixture);

    expect(router.url).not.toContain('status=');
    expect(component.state().status).toBe('');
  });

  it('renders the error state and retries the request', async () => {
    service.failWith = 'offline';
    await mount();

    expect(fixture.nativeElement.textContent).toContain('دریافت تراکنش‌ها ناموفق بود');

    service.failWith = null;
    component.retry();
    await settle(fixture);

    expect(service.calls.length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('applies the status filter to the request and the URL without lowercasing it', async () => {
    await mount();

    component.onStatusFilter('Verified');
    await settle(fixture);

    expect(component.state().status).toBe('Verified');
    expect(router.url).toContain('status=Verified');
    expect(service.calls.at(-1)?.status).toBe('Verified');
  });

  it('sends a negative gateway code', async () => {
    await mount();

    component.codeControl.setValue('-50');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle(fixture);

    expect(component.state().code).toBe('-50');
    expect(service.calls.at(-1)?.code).toBe(-50);
    expect(router.url).toContain('code=-50');
  });

  it('shows a message and omits a non-numeric gateway code', async () => {
    await mount();

    component.codeControl.setValue('12x');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle(fixture);

    expect(component.codeError()).toContain('عدد');
    expect(service.calls.at(-1)?.code).toBeUndefined();
  });

  it('blocks an inverted date range and sends neither bound', async () => {
    await mount();

    component.fromControl.setValue('2026-11-10');
    component.toControl.setValue('2026-11-01');
    await settle(fixture);

    expect(component.dateError()).toContain('قبل از شروع');
    expect(service.calls.at(-1)?.from).toBeUndefined();
    expect(service.calls.at(-1)?.to).toBeUndefined();
  });

  it('sends inclusive day bounds for a valid range', async () => {
    await mount();

    component.fromControl.setValue('2026-11-01');
    component.toControl.setValue('2026-11-10');
    await settle(fixture);

    const last = service.calls.at(-1);

    expect(last?.from).toBe(new Date('2026-11-01T00:00:00').getTime());
    expect(last?.to).toBe(new Date('2026-11-10T23:59:59.999').getTime());
  });

  it('moves to page 2 in both the request and the URL', async () => {
    service.total = 41;
    await mount();

    component.goToPage(2);
    await settle(fixture);

    expect(component.state().page).toBe(2);
    expect(router.url).toContain('page=2');
    expect(service.calls.at(-1)?.page).toBe(2);
  });

  it('resets to page 1 when the page size changes', async () => {
    service.total = 41;
    await mount({ page: '2' });

    component.onPageSizeChange(50);
    await settle(fixture);

    expect(component.state().page).toBe(1);
    expect(component.state().size).toBe(50);
    expect(router.url).toContain('size=50');
  });

  it('ignores a page size outside the closed 10/20/50 set', async () => {
    await mount();

    component.onPageSizeChange(15);

    expect(component.state().size).toBe(20);
  });

  it('mirrors a Back/Forward URL change into the state', async () => {
    await mount();

    await router.navigate(['/payments'], {
      queryParams: { status: 'Failed', page: 2 },
      replaceUrl: true,
    });
    await settle(fixture);

    expect(component.state().status).toBe('Failed');
    expect(component.state().page).toBe(2);
  });

  it('walks every page for the CSV export and never leaves the filters out', async () => {
    const rows = Array.from({ length: 100 }, (_, index) => ({
      ...PAYMENT,
      id: `p-${index}`,
    }));
    service.pages = { 1: rows, 2: rows.slice(0, 50) };
    service.total = 150;
    const createObjectUrl = vi.fn(() => 'blob:payments');
    const revokeObjectUrl = vi.fn();
    vi.spyOn(URL, 'createObjectURL').mockImplementation(createObjectUrl);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revokeObjectUrl);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    await mount({ status: 'Verified' });

    component.exportCsv();
    await settle(fixture);

    const exports = service.calls.filter((call) => call.pageSize === 100);

    expect(exports).toHaveLength(2);
    expect(exports[0]?.status).toBe('Verified');
    expect(component.exportError()).toBeNull();
    expect(createObjectUrl).toHaveBeenCalled();
  });

  it('navigates to the detail from a row and renders a real detail link', async () => {
    await mount();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.openPayment('p-1');

    expect(navigate).toHaveBeenCalledWith(['/payments', 'p-1']);

    const detail = fixture.nativeElement.querySelector(
      'tbody tr a[href="/payments/p-1"]',
    ) as HTMLAnchorElement;

    expect(detail).not.toBeNull();
    expect(detail.getAttribute('aria-label')).toContain('DB-140512-0042');
  });
});
