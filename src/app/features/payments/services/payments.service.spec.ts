import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

import { buildPaymentQuery, PaymentsService, mapPaymentListItem } from './payments.service';

const RAW_ROW = {
  id: '9a1b2c3d-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  orderId: 'order-1',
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
  createdAt: '2026-12-11T10:00:00+00:00',
  verifiedAt: '2026-12-11T10:01:00+00:00',
  lastCheckedAt: null,
  lastError: null,
};

describe('buildPaymentQuery (BO-102)', () => {
  it('serialises the filters, PascalCase status and ISO dates', () => {
    const params = buildPaymentQuery({
      status: 'Verified',
      code: -50,
      from: Date.UTC(2026, 10, 1),
      to: Date.UTC(2026, 10, 10),
      query: '  DB-1405  ',
      page: 2,
      pageSize: 50,
    });

    expect(params.get('status')).toBe('Verified');
    expect(params.get('code')).toBe('-50');
    expect(params.get('from')).toBe('2026-11-01T00:00:00.000Z');
    expect(params.get('to')).toBe('2026-11-10T00:00:00.000Z');
    expect(params.get('query')).toBe('DB-1405');
    expect(params.get('page')).toBe('2');
    expect(params.get('pageSize')).toBe('50');
  });

  it('drops empty text, missing code and non-positive paging', () => {
    const params = buildPaymentQuery({
      status: undefined,
      code: undefined,
      from: Number.NaN,
      to: Number.POSITIVE_INFINITY,
      query: '   ',
      page: 0,
      pageSize: -1,
    });

    expect(params.keys()).toEqual([]);
  });

  it('drops a negative epoch but keeps zero', () => {
    expect(buildPaymentQuery({ from: 0 }).get('from')).toBe('1970-01-01T00:00:00.000Z');
    expect(buildPaymentQuery({ from: -5 }).has('from')).toBe(false);
    expect(buildPaymentQuery({ to: -5 }).has('to')).toBe(false);
  });
});

describe('mapPaymentListItem (BO-102)', () => {
  it('keeps Toman amount, Rial gateway amount and parses dates to millis', () => {
    const item = mapPaymentListItem(RAW_ROW);

    expect(item.amount).toBe(1_250_000);
    expect(item.gatewayAmountRial).toBe(12_500_000);
    expect(item.status).toBe('Verified');
    expect(item.createdAt).toBe(Date.parse('2026-12-11T10:00:00+00:00'));
    expect(item.verifiedAt).toBe(Date.parse('2026-12-11T10:01:00+00:00'));
    expect(item.lastCheckedAt).toBeNull();
    expect(item.cardPan).toBe('502229******5995');
  });

  it('normalises a null reference and an unknown status without throwing', () => {
    const item = mapPaymentListItem({
      ...RAW_ROW,
      status: 'SomethingElse',
      referenceId: null,
      gatewayCode: null,
    });

    expect(item.referenceId).toBeNull();
    expect(item.gatewayCode).toBeNull();
    expect(item.status).toBe('SomethingElse');
  });
});

describe('PaymentsService.list (BO-102)', () => {
  let service: PaymentsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PaymentsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('calls GET /admin/payments with the built query and maps the page', async () => {
    const pending = firstValueFrom(service.list({ status: 'Verified', page: 2, pageSize: 10 }));

    const request = httpMock.expectOne(
      (req) =>
        req.url === `${environment.API_BASE_URL}/admin/payments` &&
        req.params.get('status') === 'Verified' &&
        req.params.get('page') === '2' &&
        req.params.get('pageSize') === '10',
    );

    expect(request.request.method).toBe('GET');
    request.flush({ items: [RAW_ROW], total: 41, page: 2, pageSize: 10 });

    const page = await pending;

    expect(page.total).toBe(41);
    expect(page.page).toBe(2);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.createdAt).toBe(Date.parse('2026-12-11T10:00:00+00:00'));
  });

  it('propagates an unknown id as the normalised error', async () => {
    const pending = firstValueFrom(service.list());

    httpMock
      .expectOne(`${environment.API_BASE_URL}/admin/payments`)
      .flush({}, { status: 500, statusText: 'Server Error' });

    await expect(pending).rejects.toMatchObject({ status: 500 });
  });

  it('get() calls GET /admin/payments/{id} and maps every detail field', async () => {
    const pending = firstValueFrom(service.get('p-1'));

    httpMock.expectOne(`${environment.API_BASE_URL}/admin/payments/p-1`).flush({
      ...RAW_ROW,
      orderStatus: 'Paid',
      orderTotal: 1_250_000,
      gatewayMessage: 'Verified',
      cardHash: 'HASH',
      refundReference: 'REF-1',
      refundedAt: '2026-12-11T11:00:00+00:00',
    });

    const detail = await pending;

    expect(detail.orderStatus).toBe('Paid');
    expect(detail.orderTotal).toBe(1_250_000);
    expect(detail.gatewayMessage).toBe('Verified');
    expect(detail.cardHash).toBe('HASH');
    expect(detail.refundReference).toBe('REF-1');
    expect(detail.refundedAt).toBe(Date.parse('2026-12-11T11:00:00+00:00'));
  });

  it('get() propagates a 404 with its status so the resolver can redirect', async () => {
    const pending = firstValueFrom(service.get('missing'));

    httpMock
      .expectOne(`${environment.API_BASE_URL}/admin/payments/missing`)
      .flush({ message: 'not found' }, { status: 404, statusText: 'Not Found' });

    await expect(pending).rejects.toMatchObject({ status: 404 });
  });

  it('refunds() reads the queue and maps its dates', async () => {
    const pending = firstValueFrom(service.refunds());

    httpMock.expectOne(`${environment.API_BASE_URL}/admin/payments/refunds`).flush({
      items: [
        {
          id: 'p-1',
          orderId: 'o-1',
          orderCode: 'DB-140512-0042',
          amount: 1_250_000,
          authority: 'A0000000000000000000000000000wwOGYpd',
          referenceId: '201',
          gatewayCode: -63,
          lastError: 'تسویهٔ دستی',
          verifiedAt: '2026-12-11T10:01:00+00:00',
        },
      ],
      total: 1,
    });

    const rows = await pending;

    expect(rows).toHaveLength(1);
    expect(rows[0]?.verifiedAt).toBe(Date.parse('2026-12-11T10:01:00+00:00'));
    expect(rows[0]?.lastError).toBe('تسویهٔ دستی');
  });

  it('completeRefund() posts the reference and optional note', async () => {
    const pending = firstValueFrom(
      service.completeRefund('p-1', { reference: 'REF-1', note: 'واریز شد' }),
    );

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/payments/p-1/refund/complete`);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ reference: 'REF-1', note: 'واریز شد' });

    request.flush({ status: 'Refunded', orderStatus: 'Refunded', message: 'تایید شد' });

    await expect(pending).resolves.toMatchObject({ status: 'Refunded' });
  });

  it('health() maps the last payment date to millis and keeps the flags', async () => {
    const pending = firstValueFrom(service.health());

    httpMock.expectOne(`${environment.API_BASE_URL}/admin/payments/health`).flush({
      pending2m: 5,
      pending30m: 2,
      refundPending: 3,
      mismatches: 1,
      lastPaymentAt: '2026-12-11T10:00:00+00:00',
      workerEnabled: true,
      simulatorEnabled: false,
      sandbox: false,
      configured: true,
    });

    const health = await pending;

    expect(health.lastPaymentAt).toBe(Date.parse('2026-12-11T10:00:00+00:00'));
    expect(health.workerEnabled).toBe(true);
    expect(health.configured).toBe(true);
  });

  it('health() keeps a null last payment', async () => {
    const pending = firstValueFrom(service.health());

    httpMock.expectOne(`${environment.API_BASE_URL}/admin/payments/health`).flush({
      pending2m: 0,
      pending30m: 0,
      refundPending: 0,
      mismatches: 0,
      lastPaymentAt: null,
      workerEnabled: false,
      simulatorEnabled: false,
      sandbox: true,
      configured: false,
    });

    await expect(pending).resolves.toMatchObject({ lastPaymentAt: null });
  });

  it('reconcile() posts to the admin endpoint and returns the counts', async () => {
    const pending = firstValueFrom(service.reconcile());

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/admin/payments/reconcile`);
    expect(request.request.method).toBe('POST');
    request.flush({ reconciled: 4, unverified: 2 });

    await expect(pending).resolves.toEqual({ reconciled: 4, unverified: 2 });
  });
});
