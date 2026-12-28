import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RedirectCommand, Router, convertToParamMap, provideRouter } from '@angular/router';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

import { TRAFFIC_SESSION_DETAIL_ERROR, sessionDetailResolver } from './session-detail.resolver';

const DETAIL_RAW = {
  id: 's-1',
  visitorId: 'v-1',
  startedAt: '2026-12-28T10:00:00Z',
  lastSeenAt: '2026-12-28T10:02:30Z',
  entryPath: '/',
  exitPath: '/product/phone',
  source: 'direct',
  medium: null,
  campaign: null,
  referrerUrl: null,
  referrerHost: null,
  ipAddress: '203.0.113.9',
  userAgent: 'UA-test',
  deviceType: 'desktop',
  deviceModel: null,
  browser: 'Chrome',
  browserVersion: '120',
  os: 'Windows',
  userId: null,
  pageViewCount: 1,
  category: 'mobile',
  pageViews: [
    {
      occurredAt: '2026-12-28T10:00:00Z',
      path: '/product/phone',
      pageType: 'product',
      productId: 'p-1',
      productName: 'گوشی تست',
      variantId: null,
      categorySlug: 'mobile',
      searchQuery: null,
      statusCode: 200,
      durationMs: null,
    },
  ],
};

function snapshot(id: string): [ActivatedRouteSnapshot, RouterStateSnapshot] {
  return [
    { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot,
    {} as RouterStateSnapshot,
  ];
}

describe('sessionDetailResolver', () => {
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
      sessionDetailResolver(...snapshot(id)),
    ) as Promise<unknown>;
  }

  it('returns the mapped session detail', async () => {
    const result = resolve('s-1');

    const request = httpMock.expectOne((req) =>
      req.url.endsWith('/analytics/traffic/sessions/s-1'),
    );
    expect(request.request.method).toBe('GET');
    request.flush(DETAIL_RAW);

    const resolved = (await result) as {
      session: { id: string; startedAt: number; pageViews: unknown[] };
    };
    expect(resolved.session.id).toBe('s-1');
    expect(resolved.session.startedAt).toBe(Date.parse('2026-12-28T10:00:00Z'));
    expect(resolved.session.pageViews).toHaveLength(1);
  });

  it('redirects an unknown session to the 404 page', async () => {
    const result = resolve('missing');

    httpMock
      .expectOne((req) => req.url.endsWith('/analytics/traffic/sessions/missing'))
      .flush({ message: 'نشست مورد نظر پیدا نشد.' }, { status: 404, statusText: 'Not Found' });

    const resolved = await result;

    expect(resolved).toBeInstanceOf(RedirectCommand);
    expect((resolved as RedirectCommand).redirectTo.toString()).toBe(
      TestBed.inject(Router).createUrlTree(['/404']).toString(),
    );
  });

  it('resolves other failures to the error sentence instead of rejecting', async () => {
    const result = resolve('s-1');

    httpMock
      .expectOne((req) => req.url.endsWith('/analytics/traffic/sessions/s-1'))
      .flush({ message: 'خطای سرور' }, { status: 400, statusText: 'Bad Request' });

    await expect(result).resolves.toEqual({ error: TRAFFIC_SESSION_DETAIL_ERROR });
  });
});
