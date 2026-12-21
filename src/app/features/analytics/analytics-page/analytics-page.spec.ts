import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ApiError } from '@shared/models';
import { of, throwError } from 'rxjs';

import type { AnalyticsOverview } from '../models/analytics.model';
import { AnalyticsService } from '../services/analytics.service';

import { AnalyticsPage } from './analytics-page';

const OVERVIEW: AnalyticsOverview = {
  range: '7d',
  generatedAt: '2026-12-21T08:00:00Z',
  realtimeActiveUsers: 4,
  totals: { activeUsers: 120, sessions: 150, pageViews: 320, engagementRate: 0.55 },
  sources: [{ source: 'google / organic', sessions: 80, users: 70 }],
  pages: [{ path: '/', pageViews: 200, users: 90 }],
  countries: [{ country: 'IR', users: 100 }],
  devices: [{ device: 'mobile', users: 85 }],
};

class ServiceStub {
  overview = vi.fn((range: string) => of({ ...OVERVIEW, range }));
}

async function settle(fixture: ComponentFixture<AnalyticsPage>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('AnalyticsPage', () => {
  let fixture: ComponentFixture<AnalyticsPage>;
  let component: AnalyticsPage;
  let service: ServiceStub;

  beforeEach(async () => {
    service = new ServiceStub();

    await TestBed.configureTestingModule({
      imports: [AnalyticsPage],
      providers: [
        { provide: AnalyticsService, useValue: service },
        { provide: PERMISSIONS, useValue: signal(['reports.view']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalyticsPage);
    component = fixture.componentInstance;
    await settle(fixture);
  });

  it('renders realtime, totals and the GA4 breakdowns', () => {
    expect(service.overview).toHaveBeenCalledWith('7d');
    expect(fixture.nativeElement.querySelector('[data-realtime-users]')?.textContent).toContain(
      '۴',
    );
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('آنلاین الان');
    expect(text).toContain('گوگل (جستجوی ارگانیک)');
    expect(text).toContain('ایران');
    expect(text).toContain('موبایل');
    expect(text).toContain('نرخ تعامل ۵۵٪');
  });

  it('reloads when the range changes', async () => {
    component.setRange('30d');
    await settle(fixture);

    expect(service.overview).toHaveBeenLastCalledWith('30d');
  });

  it('shows the disabled or failure message and retries', async () => {
    service.overview.mockReturnValueOnce(
      throwError(() => new ApiError('DISABLED', 'آمار بازدید در این محیط فعال نیست.', 503)),
    );
    component.load();
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('آمار بازدید در این محیط فعال نیست.');
    expect(fixture.nativeElement.querySelector('[data-realtime-users]')).toBeNull();

    service.overview.mockReturnValueOnce(of(OVERVIEW));
    fixture.nativeElement.querySelector('app-error-state button')?.click();
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-realtime-users]')).not.toBeNull();
  });
});
