import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import { Observable, Subject, of, throwError } from 'rxjs';

import type { RefundQueueItem, RefundResult } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

import { RefundQueue } from './refund-queue';

const ROW: RefundQueueItem = {
  id: 'p-1',
  orderId: 'o-1',
  orderCode: 'DB-140512-0042',
  amount: 1_250_000,
  authority: 'A0000000000000000000000000000wwOGYpd',
  referenceId: '201',
  gatewayCode: -63,
  lastError: 'درخواست عودت پس از ۳۰ دقیقه؛ تسویهٔ دستی',
  verifiedAt: 1_766_000_000_000,
};

const ROW_2: RefundQueueItem = {
  ...ROW,
  id: 'p-2',
  orderId: 'o-2',
  orderCode: 'DB-140512-0043',
  authority: 'A0000000000000000000000000000second',
  referenceId: null,
  amount: 800_000,
  verifiedAt: 1_765_000_000_000,
};

class PaymentsServiceStub {
  rows: readonly RefundQueueItem[] = [ROW, ROW_2];

  fail = false;

  hang = false;

  complete$: Observable<RefundResult> = of({
    status: 'Refunded',
    orderStatus: 'Refunded',
    message: 'عودت تایید شد.',
  });

  completed: { id: string; reference: string; note?: string }[] = [];

  refundsCalls = 0;

  refunds(): Observable<readonly RefundQueueItem[]> {
    this.refundsCalls += 1;

    if (this.hang) {
      return new Subject<readonly RefundQueueItem[]>();
    }

    return this.fail ? throwError(() => new Error('offline')) : of([...this.rows]);
  }

  completeRefund(
    id: string,
    input: { reference: string; note?: string },
  ): Observable<RefundResult> {
    this.completed.push({ id, ...input });
    return this.complete$;
  }
}

async function settle(fixture: ComponentFixture<RefundQueue>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('RefundQueue (BO-105)', () => {
  let fixture: ComponentFixture<RefundQueue>;
  let component: RefundQueue;
  let service: PaymentsServiceStub;
  let permissions: WritableSignal<readonly string[]>;
  let toast: { success: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = new PaymentsServiceStub();
    permissions = signal<readonly string[]>(['payments.manage']);
    toast = { success: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [RefundQueue],
      providers: [
        { provide: PaymentsService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: PERMISSIONS, useValue: permissions },
        provideRouter([{ path: '**', children: [] }]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RefundQueue);
    component = fixture.componentInstance;
    await settle(fixture);
  });

  it('renders one row per RefundPending item with its amount and reason', async () => {
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');

    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('DB-140512-0042');
    expect(rows[0].textContent).toContain('۱٬۲۵۰٬۰۰۰');
    expect(rows[0].textContent).toContain('تسویهٔ دستی');
  });

  it('renders the empty queue state when there is nothing to settle', async () => {
    service.rows = [];
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('صف عودت خالی است');
  });

  it('renders the error state and retries', async () => {
    service.fail = true;
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('دریافت صف عودت ناموفق بود');

    service.fail = false;
    service.refundsCalls = 0;
    component.retry();
    await settle(fixture);

    expect(service.refundsCalls).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('filters in memory by order code, authority, reference or reason', async () => {
    component.queryControl.setValue('0043');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle(fixture);

    expect(component.filtered()).toHaveLength(1);
    expect(component.filtered()[0]?.id).toBe('p-2');
  });

  it('filters by the inclusive verifiedAt range', () => {
    const date = new Date(ROW.verifiedAt!);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;

    component.fromControl.setValue(iso);
    component.toControl.setValue(iso);

    expect(component.filtered().map((item) => item.id)).toContain('p-1');
    expect(component.filtered().map((item) => item.id)).not.toContain('p-2');
  });

  it('blocks an inverted range and falls back to no date filter', () => {
    component.fromControl.setValue('2026-11-10');
    component.toControl.setValue('2026-11-01');

    expect(component.dateError()).toContain('قبل از شروع');
    expect(component.filtered()).toHaveLength(2);
  });

  it('clears every filter', () => {
    component.queryControl.setValue('DB');
    component.fromControl.setValue('2026-11-01');
    component.clearFilters();

    expect(component.query()).toBe('');
    expect(component.from()).toBeNull();
    expect(component.hasFilters()).toBe(false);
  });

  it('refuses to confirm without a bank reference', () => {
    component.openConfirm(ROW);
    component.confirm();

    expect(service.completed).toHaveLength(0);
    expect(component.formError()).toContain('شمارهٔ پیگیری');
  });

  it('posts the reference and note, then reloads the queue', () => {
    const before = service.refundsCalls;

    component.openConfirm(ROW);
    component.form.controls.reference.setValue(' REF-123 ');
    component.form.controls.note.setValue('واریز شد');
    component.confirm();
    fixture.detectChanges();

    expect(service.completed).toEqual([{ id: 'p-1', reference: 'REF-123', note: 'واریز شد' }]);
    expect(component.dialogItem()).toBeNull();
    expect(toast.success).toHaveBeenCalled();
    expect(service.refundsCalls).toBe(before + 1);
  });

  it('sends one request when the confirm button is clicked twice', () => {
    service.complete$ = new Subject<RefundResult>();
    component.openConfirm(ROW);
    component.form.controls.reference.setValue('REF-1');

    component.confirm();
    component.confirm();

    expect(service.completed).toHaveLength(1);
  });

  it('keeps the dialog open with the 409 message on a second confirmation', () => {
    service.complete$ = throwError(
      () => new ApiError('CONFLICT', 'این پرداخت قبلاً عودت شده است.', 409),
    );
    component.openConfirm(ROW);
    component.form.controls.reference.setValue('REF-1');

    component.confirm();
    fixture.detectChanges();

    expect(component.dialogItem()).not.toBeNull();
    expect(component.formError()).toContain('قبلاً عودت');
  });

  it('hides the write action without payments.manage and refuses direct calls', () => {
    permissions.set([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-confirm-refund]')).toBeNull();

    component.openConfirm(ROW);
    expect(component.dialogItem()).toBeNull();
  });

  it('links each row to its order and transaction', () => {
    expect(fixture.nativeElement.querySelector('a[href="/orders/o-1"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/payments/p-1"]')).not.toBeNull();
  });
});
