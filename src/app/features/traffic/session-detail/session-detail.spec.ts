import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import type { TrafficSessionDetail } from '../models/traffic.model';

import { SessionDetail } from './session-detail';
import type { TrafficSessionDetailResult } from './session-detail.resolver';
import { TRAFFIC_SESSION_DETAIL_ERROR } from './session-detail.resolver';

const SESSION: TrafficSessionDetail = {
  id: 's-1',
  visitorId: 'v-1',
  startedAt: Date.UTC(2026, 11, 28, 10, 0),
  lastSeenAt: Date.UTC(2026, 11, 28, 10, 2, 30),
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
  medium: 'referral',
  campaign: 'winter',
  referrerUrl: 'https://torob.com/p/1',
  userAgent: 'UA-torob-browser',
  deviceModel: 'Pixel 8',
  browserVersion: '120',
  category: 'mobile',
  pageViews: [
    {
      occurredAt: Date.UTC(2026, 11, 28, 10, 0),
      path: '/',
      pageType: 'home',
      productId: null,
      productName: null,
      variantId: null,
      categorySlug: null,
      searchQuery: null,
      statusCode: 200,
      durationMs: 90_000,
    },
    {
      occurredAt: Date.UTC(2026, 11, 28, 10, 1, 30),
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

describe('SessionDetail', () => {
  let fixture: ComponentFixture<SessionDetail>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionDetail],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionDetail);
    router = TestBed.inject(Router);
  });

  function render(detail: TrafficSessionDetailResult | null): void {
    fixture.componentRef.setInput('detail', detail);
    fixture.detectChanges();
  }

  it('renders the session profile, timeline, product name and durations', () => {
    render({ session: SESSION });

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('203.0.113.9');
    expect(text).toContain('موبایل');
    expect(text).toContain('(Pixel 8)');
    expect(text).toContain('Chrome');
    expect(text).toContain('120');
    expect(text).toContain('Android');
    expect(text).toContain('ترب');
    expect(text).toContain('referral');
    expect(text).toContain('winter');
    expect(text).toContain('torob.com');
    expect(text).toContain('https://torob.com/p/1');
    expect(text).toContain('۱۴۰۵/۱۰/۰۷، ۱۳:۳۰');
    expect(text).toContain('UA-torob-browser');
    expect(text).toContain('گوشی تست');
    expect(text).toContain('مدت در صفحه: ۱ دقیقه و ۳۰ ثانیه');

    const pages = fixture.nativeElement.querySelectorAll('[data-session-page]');
    expect(pages).toHaveLength(2);
    expect((pages[0] as HTMLElement).textContent).toContain('/');
    expect((pages[0] as HTMLElement).textContent).toContain('صفحه اصلی');
    expect((pages[1] as HTMLElement).textContent).toContain('/product/phone');
    expect((pages[1] as HTMLElement).textContent).toContain('محصول');
    expect(fixture.nativeElement.querySelectorAll('[data-session-duration]')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('[data-session-product]')).toHaveLength(1);
    expect((pages[1] as HTMLElement).querySelector('[data-session-duration]')).toBeNull();
  });

  it('renders a session without products or optional attribution values', () => {
    const minimal: TrafficSessionDetail = {
      ...SESSION,
      source: 'direct',
      referrerHost: null,
      referrerUrl: null,
      medium: null,
      campaign: null,
      deviceModel: null,
      browserVersion: null,
      category: null,
      exitPath: null,
      userId: null,
      pageViewCount: 1,
      pageViews: [
        {
          occurredAt: Date.UTC(2026, 11, 28, 10, 0),
          path: '/',
          pageType: 'home',
          productId: null,
          productName: null,
          variantId: null,
          categorySlug: null,
          searchQuery: null,
          statusCode: 200,
          durationMs: null,
        },
      ],
    };

    render({ session: minimal });

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('مستقیم');
    expect(text).toContain('مهمان');
    expect(text).not.toContain('مدت در صفحه:');
    expect(fixture.nativeElement.querySelector('[data-session-product]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-session-duration]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('[data-session-page]')).toHaveLength(1);
  });

  it('shows the loading block until a result is bound', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-session-timeline]')).toBeNull();
  });

  it('renders the error block and retries through the router', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    render({ error: TRAFFIC_SESSION_DETAIL_ERROR });

    const block = fixture.nativeElement.querySelector('[data-session-error]') as HTMLElement;
    expect(block.textContent).toContain(TRAFFIC_SESSION_DETAIL_ERROR);

    (block.querySelector('app-error-state button') as HTMLButtonElement).click();
    expect(navigate).toHaveBeenCalledWith(router.url, { onSameUrlNavigation: 'reload' });
  });
});
