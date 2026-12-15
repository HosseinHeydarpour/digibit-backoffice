import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter, RedirectCommand, Router } from '@angular/router';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

import { PAYMENT_DETAIL_ERROR, paymentDetailResolver } from './payment-detail.resolver';

const RAW_DETAIL = {
  id: '9a1b2c3d-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  orderId: '00000000-0000-0000-0000-000000000001',
  orderCode: 'DB-140512-0042',
  orderStatus: 'Paid',
  orderTotal: 1_250_000,
  authority: 'A0000000000000000000000000000wwOGYpd',
  amount: 1_250_000,
  gatewayAmountRial: 12_500_000,
  status: 'Verified',
  referenceId: '201',
  gatewayCode: 100,
  gatewayMessage: 'Verified',
  cardPan: '502229******5995',
  cardHash: '1EBE3EBEBE35C7EC0F8D6EE4F2F859107A87822CA179BC9528767EA7B5489B69',
  fee: 1000,
  feeType: 'Merchant',
  attempts: 2,
  createdAt: '2026-12-11T10:00:00+00:00',
  verifiedAt: '2026-12-11T10:01:00+00:00',
  lastCheckedAt: null,
  lastError: null,
  refundReference: null,
  refundedAt: null,
};

function snapshot(id: string): [ActivatedRouteSnapshot, RouterStateSnapshot] {
  return [
    { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot,
    {} as RouterStateSnapshot,
  ];
}

describe('paymentDetailResolver (BO-103)', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function resolve(id: string) {
    return TestBed.runInInjectionContext(() =>
      paymentDetailResolver(...snapshot(id)),
    ) as Promise<unknown>;
  }

  it('returns the mapped detail the API answers with', async () => {
    const result = resolve(RAW_DETAIL.id);

    const request = httpMock.expectOne((r) => r.url.endsWith(`/admin/payments/${RAW_DETAIL.id}`));
    expect(request.request.method).toBe('GET');
    request.flush(RAW_DETAIL);

    const resolved = (await result) as { payment: { createdAt: number; orderCode: string } };

    expect(resolved.payment.orderCode).toBe('DB-140512-0042');
    expect(resolved.payment.createdAt).toBe(Date.parse('2026-12-11T10:00:00+00:00'));
  });

  it('a missing id redirects to /404 instead of an empty page', async () => {
    const result = resolve('missing');

    httpMock
      .expectOne((r) => r.url.endsWith('/admin/payments/missing'))
      .flush(
        { error: { code: 'NOT_FOUND', message: 'موردی با این شناسه یافت نشد.' } },
        { status: 404, statusText: 'Not Found' },
      );

    const resolved = await result;

    expect(resolved).toBeInstanceOf(RedirectCommand);
    expect((resolved as RedirectCommand).redirectTo.toString()).toBe(
      TestBed.inject(Router).createUrlTree(['/404']).toString(),
    );
  });

  it('any other failure resolves to the error sentence, never a rejection', async () => {
    const result = resolve(RAW_DETAIL.id);

    httpMock
      .expectOne((r) => r.url.endsWith(`/admin/payments/${RAW_DETAIL.id}`))
      .flush({ message: 'boom' }, { status: 400, statusText: 'Bad Request' });

    await expect(result).resolves.toEqual({ error: PAYMENT_DETAIL_ERROR });
  });
});
