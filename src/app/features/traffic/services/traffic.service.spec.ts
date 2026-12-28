import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { ApiError } from '@shared/models';
import { firstValueFrom } from 'rxjs';

import {
  TrafficService,
  buildTrafficSessionsParams,
  mapTrafficOverview,
  mapTrafficSessionDetail,
  mapTrafficSessionRow,
} from './traffic.service';

const OVERVIEW_RAW = {
  range: '7d',
  generatedAt: '2026-12-28T10:00:00Z',
  totals: { sessions: 4, visitors: 3, pageViews: 9, avgPagesPerSession: 2.25 },
  sources: [{ source: 'torob', sessions: 2, visitors: 2 }],
  devices: [{ deviceType: 'mobile', sessions: 3 }],
  browsers: [{ browser: 'Chrome', sessions: 3 }],
  topPages: [{ path: '/', pageType: 'home', pageViews: 4 }],
  topProducts: [
    { productId: 'p-1', path: '/product/phone', name: 'گوشی', pageViews: 3, sessions: 2 },
  ],
};

const SESSION_RAW = {
  id: 's-1',
  visitorId: 'v-1',
  startedAt: '2026-12-28T10:00:00Z',
  lastSeenAt: '2026-12-28T10:05:00Z',
  entryPath: '/',
  exitPath: '/product/phone',
  source: 'torob',
  referrerHost: 'torob.com',
  ipAddress: '203.0.113.9',
  deviceType: 'mobile',
  browser: 'Chrome',
  os: 'Android',
  pageViewCount: 2,
  userId: null,
};

const DETAIL_RAW = {
  ...SESSION_RAW,
  medium: 'referral',
  campaign: 'winter',
  referrerUrl: 'https://torob.com/p/1',
  userAgent: 'UA-test',
  deviceModel: 'Pixel 8',
  browserVersion: '120',
  category: 'mobile',
  pageViews: [
    {
      occurredAt: '2026-12-28T10:00:00Z',
      path: '/',
      pageType: 'home',
      productId: null,
      productName: null,
      variantId: null,
      categorySlug: null,
      searchQuery: null,
      statusCode: 200,
      durationMs: 1500,
    },
    {
      occurredAt: '2026-12-28T10:00:01.500Z',
      path: '/product/phone',
      pageType: 'product',
      productId: 'p-1',
      productName: 'گوشی',
      variantId: null,
      categorySlug: 'mobile',
      searchQuery: null,
      statusCode: 200,
      durationMs: null,
    },
  ],
};

describe('TrafficService', () => {
  let service: TrafficService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TrafficService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('requests the overview with the range and maps generatedAt to UTC milliseconds', async () => {
    const result = firstValueFrom(service.overview('30d'));

    const request = httpMock.expectOne(
      (req) =>
        req.url === `${environment.API_BASE_URL}/analytics/traffic/overview` &&
        req.params.get('range') === '30d',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ ...OVERVIEW_RAW, range: '30d' });

    const overview = await result;
    expect(overview.range).toBe('30d');
    expect(overview.generatedAt).toBe(Date.parse('2026-12-28T10:00:00Z'));
    expect(overview.totals.pageViews).toBe(9);
    expect(overview.topProducts[0].name).toBe('گوشی');
  });

  it('normalises API errors for the overview', async () => {
    const result = firstValueFrom(service.overview('today'));

    httpMock
      .expectOne((req) => req.url === `${environment.API_BASE_URL}/analytics/traffic/overview`)
      .flush({ message: 'بازهٔ زمانی نامعتبر است.' }, { status: 400, statusText: 'Bad Request' });

    const error = await result.catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).message).toBe('بازهٔ زمانی نامعتبر است.');
  });

  it('sends session filters and paging as query params and maps session dates', async () => {
    const result = firstValueFrom(
      service.sessions({
        range: '7d',
        source: ' torob ',
        device: 'mobile',
        browser: 'Chrome',
        page: 2,
        pageSize: 25,
      }),
    );

    const request = httpMock.expectOne(
      (req) => req.url === `${environment.API_BASE_URL}/analytics/traffic/sessions`,
    );
    expect(request.request.params.get('range')).toBe('7d');
    expect(request.request.params.get('source')).toBe('torob');
    expect(request.request.params.get('device')).toBe('mobile');
    expect(request.request.params.get('browser')).toBe('Chrome');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('25');

    request.flush({ items: [SESSION_RAW], total: 26, page: 2, pageSize: 25 });

    const page = await result;
    expect(page.total).toBe(26);
    expect(page.page).toBe(2);
    expect(page.items[0].startedAt).toBe(Date.parse('2026-12-28T10:00:00Z'));
    expect(page.items[0].lastSeenAt).toBe(Date.parse('2026-12-28T10:05:00Z'));
    expect(page.items[0].ipAddress).toBe('203.0.113.9');
  });

  it('drops empty filters and non-positive paging values from the sessions query', () => {
    const params = buildTrafficSessionsParams({
      range: 'today',
      source: '   ',
      device: undefined,
      browser: '',
      page: 0,
      pageSize: -1,
    });

    expect(params.keys()).toEqual(['range']);
    expect(params.get('range')).toBe('today');
  });

  it('requests one session with an encoded id and maps timeline dates and nulls', async () => {
    const result = firstValueFrom(service.session('s 1'));

    const request = httpMock.expectOne(
      (req) => req.url === `${environment.API_BASE_URL}/analytics/traffic/sessions/s%201`,
    );
    expect(request.request.method).toBe('GET');
    request.flush(DETAIL_RAW);

    const detail = await result;
    expect(detail.startedAt).toBe(Date.parse('2026-12-28T10:00:00Z'));
    expect(detail.pageViews[0].occurredAt).toBe(Date.parse('2026-12-28T10:00:00Z'));
    expect(detail.pageViews[0].durationMs).toBe(1500);
    expect(detail.pageViews[1].occurredAt).toBe(Date.parse('2026-12-28T10:00:01.500Z'));
    expect(detail.pageViews[1].durationMs).toBeNull();
    expect(detail.deviceModel).toBe('Pixel 8');
  });

  it('normalises 404 errors for session detail', async () => {
    const result = firstValueFrom(service.session('missing'));

    httpMock
      .expectOne(
        (req) => req.url === `${environment.API_BASE_URL}/analytics/traffic/sessions/missing`,
      )
      .flush({ message: 'نشست مورد نظر پیدا نشد.' }, { status: 404, statusText: 'Not Found' });

    const error = await result.catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  it('keeps mapping helpers safe for nullable product names', () => {
    const overview = mapTrafficOverview({
      ...OVERVIEW_RAW,
      generatedAt: 1_700_000_000_000,
      topProducts: [
        { productId: 'deleted', path: '/product/old', name: null, pageViews: 1, sessions: 1 },
      ],
    } as Parameters<typeof mapTrafficOverview>[0]);
    const session = mapTrafficSessionRow({
      ...SESSION_RAW,
      startedAt: 1,
      lastSeenAt: 2,
    } as Parameters<typeof mapTrafficSessionRow>[0]);
    const detail = mapTrafficSessionDetail({
      ...DETAIL_RAW,
      startedAt: 1,
      lastSeenAt: 2,
      pageViews: [{ ...DETAIL_RAW.pageViews[0], occurredAt: 5 }],
    } as Parameters<typeof mapTrafficSessionDetail>[0]);

    expect(overview.topProducts[0].name).toBeNull();
    expect(session.startedAt).toBe(1);
    expect(detail.pageViews[0].occurredAt).toBe(5);
  });
});
