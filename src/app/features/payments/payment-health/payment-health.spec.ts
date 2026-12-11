import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { Observable, of, throwError } from 'rxjs';

import type { PaymentHealth, ReconcileResult } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

import { PaymentHealthPage } from './payment-health';

const HEALTH: PaymentHealth = {
  pending2m: 5,
  pending30m: 2,
  refundPending: 3,
  mismatches: 1,
  lastPaymentAt: 1_766_000_000_000,
  workerEnabled: true,
  simulatorEnabled: false,
  sandbox: false,
  configured: true,
};

class PaymentsServiceStub {
  healthResult: PaymentHealth = HEALTH;

  fail = false;

  healthCalls = 0;

  reconcile$: Observable<ReconcileResult> = of({ reconciled: 4, unverified: 2 });

  reconcileCalls = 0;

  health(): Observable<PaymentHealth> {
    this.healthCalls += 1;
    return this.fail ? throwError(() => new Error('offline')) : of(this.healthResult);
  }

  reconcile(): Observable<ReconcileResult> {
    this.reconcileCalls += 1;
    return this.reconcile$;
  }
}

async function settle(fixture: ComponentFixture<PaymentHealthPage>): Promise<void> {
  // The page keeps a one-minute interval alive; `whenStable()` would wait for
  // zone to be task-free and never resolve. The stub answers synchronously, so
  // one render plus a microtask is the settled state for these tests.
  fixture.detectChanges();
  await Promise.resolve();
  fixture.detectChanges();
}

describe('PaymentHealthPage (BO-106)', () => {
  let fixture: ComponentFixture<PaymentHealthPage>;
  let component: PaymentHealthPage;
  let service: PaymentsServiceStub;
  let permissions: WritableSignal<readonly string[]>;
  let router: Router;
  let toast: { success: ReturnType<typeof vi.fn> };
  let confirm: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    service = new PaymentsServiceStub();
    permissions = signal<readonly string[]>(['payments.view', 'payments.manage']);
    toast = { success: vi.fn() };
    confirm = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [PaymentHealthPage],
      providers: [
        { provide: PaymentsService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm } },
        { provide: PERMISSIONS, useValue: permissions },
        provideRouter([{ path: '**', children: [] }]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(PaymentHealthPage);
    component = fixture.componentInstance;
    await settle(fixture);
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('renders the four counters and the worker/config state', () => {
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('در انتظار بیش از ۲ دقیقه');
    expect(fixture.nativeElement.querySelector('[data-pending-2m]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-pending-30m]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-refund-pending]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-mismatches]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-worker-status]').textContent).toContain(
      'فعال',
    );
    expect(fixture.nativeElement.querySelector('[data-configured-status]').textContent).toContain(
      'آماده',
    );
  });

  it('shows the all-clear state when every counter is zero', async () => {
    service.healthResult = {
      ...HEALTH,
      pending2m: 0,
      pending30m: 0,
      refundPending: 0,
      mismatches: 0,
    };
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-health-clear]')).not.toBeNull();
  });

  it('warns when the reconciliation worker is disabled', async () => {
    service.healthResult = { ...HEALTH, workerEnabled: false };
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-worker-warning]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-worker-status]').textContent).toContain(
      'غیرفعال',
    );
  });

  it('warns for sandbox and the simulator', async () => {
    service.healthResult = { ...HEALTH, sandbox: true, simulatorEnabled: true };
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-sandbox-warning]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-simulator-warning]')).not.toBeNull();
  });

  it('renders the initial error state and retries', async () => {
    service.fail = true;
    component.health.set(null);
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('دریافت وضعیت درگاه ناموفق بود');

    service.fail = false;
    const before = service.healthCalls;
    component.retry();
    await settle(fixture);

    expect(service.healthCalls).toBe(before + 1);
    expect(fixture.nativeElement.querySelector('[data-pending-2m]')).not.toBeNull();
  });

  it('keeps the last good numbers when a later poll fails', async () => {
    service.fail = true;
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-stale-warning]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-pending-2m]')).not.toBeNull();
  });

  it('asks before a manual reconcile and refuses to run when declined', async () => {
    confirm.mockResolvedValue(false);

    await component.reconcile();

    expect(confirm).toHaveBeenCalled();
    expect(service.reconcileCalls).toBe(0);
  });

  it('runs reconcile, reports the counts and refreshes the health', async () => {
    const before = service.healthCalls;

    await component.reconcile();
    await settle(fixture);

    expect(service.reconcileCalls).toBe(1);
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('۴'));
    expect(service.healthCalls).toBe(before + 1);
    expect(fixture.nativeElement.querySelector('[data-last-run]')).not.toBeNull();
  });

  it('hides reconcile without payments.manage and refuses a direct call', async () => {
    permissions.set(['payments.view']);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-reconcile]')).toBeNull();

    await component.reconcile();
    expect(service.reconcileCalls).toBe(0);
  });

  it('links each counter to the filtered list it describes', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.openPending();
    expect(navigate).toHaveBeenCalledWith(['/payments'], {
      queryParams: { status: 'Pending' },
    });

    component.openMismatches();
    expect(navigate).toHaveBeenCalledWith(['/payments'], { queryParams: { code: '-50' } });

    component.openRefunds();
    expect(navigate).toHaveBeenCalledWith(['/payments/refunds']);
  });

  it('polls only while the tab is visible', () => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    const hiddenBefore = service.healthCalls;

    component.poll();
    expect(service.healthCalls).toBe(hiddenBefore);

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    component.poll();
    expect(service.healthCalls).toBe(hiddenBefore + 1);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(service.healthCalls).toBe(hiddenBefore + 2);
  });
});
