import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApiError } from '@shared/models';
import type { Page } from '@shared/models';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type {
  TrafficOverview,
  TrafficRange,
  TrafficSessionDetail,
  TrafficSessionRow,
  TrafficSessionsQuery,
} from '../models/traffic.model';
import { TrafficService } from '../services/traffic.service';

import { TrafficPage } from './traffic-page';

const OVERVIEW: TrafficOverview = {
  range: '7d',
  generatedAt: Date.UTC(2026, 11, 28, 10, 0),
  totals: { sessions: 2, visitors: 2, pageViews: 4, avgPagesPerSession: 2 },
  sources: [{ source: 'torob', sessions: 1, visitors: 1 }],
  devices: [{ deviceType: 'mobile', sessions: 1 }],
  browsers: [{ browser: 'Chrome', sessions: 1 }],
  topPages: [{ path: '/', pageType: 'home', pageViews: 2 }],
  topProducts: [
    { productId: 'p-1', path: '/product/phone', name: 'گوشی تست', pageViews: 2, sessions: 1 },
  ],
};

const SESSION: TrafficSessionRow = {
  id: 's-1',
  visitorId: 'v-1',
  startedAt: Date.UTC(2026, 11, 28, 10, 0),
  lastSeenAt: Date.UTC(2026, 11, 28, 10, 5),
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

const PAGE: Page<TrafficSessionRow> = {
  items: [SESSION],
  total: 1,
  page: 1,
  pageSize: 25,
};

const DETAIL = {
  ...SESSION,
  medium: null,
  campaign: null,
  referrerUrl: 'https://torob.com/p/1',
  userAgent: 'UA-test',
  deviceModel: null,
  browserVersion: '120',
  category: null,
  pageViews: [],
} satisfies TrafficSessionDetail;

class TrafficServiceStub {
  overviewData: TrafficOverview = OVERVIEW;

  pageData: Page<TrafficSessionRow> = PAGE;

  fail = false;

  hang = false;

  readonly sessionQueries: TrafficSessionsQuery[] = [];

  readonly overview = vi.fn((range: TrafficRange): Observable<TrafficOverview> => {
    if (this.hang) {
      return NEVER;
    }
    if (this.fail) {
      return throwError(() => new ApiError('TEST', 'خطای تست دریافت آمار', 500));
    }
    return of({ ...this.overviewData, range });
  });

  readonly sessions = vi.fn((query: TrafficSessionsQuery): Observable<Page<TrafficSessionRow>> => {
    this.sessionQueries.push(query);
    if (this.hang) {
      return NEVER;
    }
    if (this.fail) {
      return throwError(() => new ApiError('TEST', 'خطای تست دریافت آمار', 500));
    }
    return of(this.pageData);
  });

  readonly session = vi.fn(() => of(DETAIL));
}

describe('TrafficPage', () => {
  let stub: TrafficServiceStub;
  let harness: RouterTestingHarness;
  let fixture: ComponentFixture<TrafficPage>;
  let component: TrafficPage;
  let router: Router;

  beforeEach(async () => {
    stub = new TrafficServiceStub();

    await TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'traffic', component: TrafficPage }]),
        { provide: TrafficService, useValue: stub },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function mount(url = '/traffic'): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    fixture = harness.fixture as unknown as ComponentFixture<TrafficPage>;
    component = harness.routeDebugElement!.componentInstance as TrafficPage;
    await settle();
  }

  function urlParams(): URLSearchParams {
    return new URLSearchParams(router.url.split('?')[1] ?? '');
  }

  it('renders totals, breakdowns and sessions with Persian labels', async () => {
    await mount();

    expect(stub.overview).toHaveBeenCalledWith('7d');
    expect(stub.sessions).toHaveBeenCalledWith({
      range: '7d',
      source: undefined,
      device: undefined,
      browser: undefined,
      page: 1,
      pageSize: 25,
    });

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('نشست‌ها');
    expect(text).toContain('بازدیدکنندگان');
    expect(text).toContain('ترب');
    expect(text).toContain('موبایل');
    expect(text).toContain('Chrome');
    expect(text).toContain('گوشی تست');
    expect(fixture.nativeElement.querySelectorAll('[data-session-row]')).toHaveLength(1);
    expect(
      fixture.nativeElement.querySelector('[data-traffic-total-sessions]')?.textContent,
    ).toContain('۲');
  });

  it('shows the loading state while the first request is in flight', async () => {
    stub.hang = true;
    await mount();

    expect(fixture.nativeElement.querySelector('[data-traffic-loading]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-session-row]')).toBeNull();
  });

  it('shows an error state and retries into data', async () => {
    stub.fail = true;
    await mount();

    const errorBlock = fixture.nativeElement.querySelector('[data-traffic-error]') as HTMLElement;
    expect(errorBlock.textContent).toContain('خطای تست دریافت آمار');

    stub.fail = false;
    (errorBlock.querySelector('app-error-state button') as HTMLButtonElement).click();
    await settle();

    expect(stub.overview).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-traffic-error]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('[data-session-row]')).toHaveLength(1);
  });

  it('shows the empty state when the range has no traffic', async () => {
    stub.overviewData = {
      ...OVERVIEW,
      totals: { sessions: 0, visitors: 0, pageViews: 0, avgPagesPerSession: 0 },
      sources: [],
      devices: [],
      browsers: [],
      topPages: [],
      topProducts: [],
    };
    stub.pageData = { items: [], total: 0, page: 1, pageSize: 25 };
    await mount();

    const empty = fixture.nativeElement.querySelector('[data-traffic-empty]') as HTMLElement;
    expect(empty).not.toBeNull();
    expect(empty.textContent).toContain('هنوز بازدیدی ثبت نشده است');
    expect(fixture.nativeElement.querySelector('[data-session-row]')).toBeNull();
  });

  it('offers clearing filters when a filtered session list is empty', async () => {
    stub.pageData = { items: [], total: 0, page: 1, pageSize: 25 };
    await mount('/traffic?source=torob');

    expect(fixture.nativeElement.querySelector('[data-traffic-filtered-empty]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-traffic-empty]')).toBeNull();

    (
      fixture.nativeElement.querySelector('[data-clear-traffic-filters]') as HTMLButtonElement
    ).click();
    await settle();

    expect(urlParams().get('source')).toBeNull();
    expect(stub.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: undefined, page: 1 }),
    );
  });

  it('writes range, filters and paging changes to the URL and resets page on filters', async () => {
    await mount();
    const initialCalls = stub.sessions.mock.calls.length;

    component.setRange('30d');
    await settle();
    expect(urlParams().get('range')).toBe('30d');
    expect(stub.overview).toHaveBeenLastCalledWith('30d');

    component.setSource('torob');
    await settle();
    expect(urlParams().get('source')).toBe('torob');
    expect(urlParams().get('range')).toBe('30d');
    expect(stub.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ range: '30d', source: 'torob', page: 1 }),
    );

    component.setDevice('mobile');
    await settle();
    expect(urlParams().get('device')).toBe('mobile');

    component.setBrowser('Chrome');
    await settle();
    expect(urlParams().get('browser')).toBe('Chrome');

    component.onPageChange({ first: 25, rows: 25 });
    await settle();
    expect(urlParams().get('page')).toBe('2');
    expect(stub.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, pageSize: 25 }),
    );

    component.onPageChange({ first: 0, rows: 10 });
    await settle();
    expect(urlParams().get('page')).toBeNull();
    expect(urlParams().get('pageSize')).toBe('10');
    expect(stub.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, pageSize: 10 }),
    );

    // One request per real change, never a duplicate from the URL echo.
    expect(stub.sessions.mock.calls.length).toBe(initialCalls + 6);
  });

  it('restores a shared URL into its first request', async () => {
    await mount('/traffic?range=30d&source=torob&device=mobile&browser=Chrome&page=2&pageSize=10');

    expect(stub.overview).toHaveBeenCalledWith('30d');
    expect(stub.sessions).toHaveBeenCalledWith({
      range: '30d',
      source: 'torob',
      device: 'mobile',
      browser: 'Chrome',
      page: 2,
      pageSize: 10,
    });
  });

  it('mirrors URL-only changes into state and a new request for Back/Forward', async () => {
    await mount();

    await harness.navigateByUrl('/traffic?range=today&device=tablet&page=2');
    await settle();

    expect(component.query()).toMatchObject({
      range: 'today',
      device: 'tablet',
      page: 2,
    });
    expect(stub.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ range: 'today', device: 'tablet', page: 2 }),
    );

    await harness.navigateByUrl('/traffic?range=30d&source=torob');
    await settle();

    expect(component.query()).toMatchObject({
      range: '30d',
      source: 'torob',
      device: '',
      page: 1,
    });
    expect(stub.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ range: '30d', source: 'torob', device: undefined, page: 1 }),
    );
  });

  it('opens the session detail from a row and renders the details link', async () => {
    await mount();

    const link = fixture.nativeElement.querySelector('[data-session-row] a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/traffic/s-1');

    const navigate = vi.spyOn(router, 'navigate');
    (fixture.nativeElement.querySelector('[data-session-row]') as HTMLElement).click();
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/traffic', 's-1']);
  });
});
