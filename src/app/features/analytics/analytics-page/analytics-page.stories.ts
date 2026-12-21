import { provideRouter } from '@angular/router';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, of, throwError } from 'rxjs';

import type { AnalyticsOverview } from '../models/analytics.model';
import { AnalyticsService } from '../services/analytics.service';

import { AnalyticsPage } from './analytics-page';

const OVERVIEW: AnalyticsOverview = {
  range: '7d',
  generatedAt: '2026-12-21T08:00:00Z',
  realtimeActiveUsers: 4,
  totals: { activeUsers: 120, sessions: 150, pageViews: 320, engagementRate: 0.55 },
  sources: [
    { source: 'google / organic', sessions: 80, users: 70 },
    { source: '(direct) / (none)', sessions: 45, users: 40 },
    { source: 'instagram.com / referral', sessions: 25, users: 22 },
  ],
  pages: [
    { path: '/', pageViews: 200, users: 90 },
    { path: '/products', pageViews: 64, users: 41 },
    { path: '/category/cables', pageViews: 38, users: 24 },
  ],
  countries: [
    { country: 'IR', users: 112 },
    { country: 'AE', users: 5 },
    { country: 'DE', users: 3 },
  ],
  devices: [
    { device: 'mobile', users: 85 },
    { device: 'desktop', users: 31 },
    { device: 'tablet', users: 4 },
  ],
};

const EMPTY: AnalyticsOverview = {
  range: 'today',
  generatedAt: '2026-12-21T08:00:00Z',
  realtimeActiveUsers: 0,
  totals: { activeUsers: 0, sessions: 0, pageViews: 0, engagementRate: 0 },
  sources: [],
  pages: [],
  countries: [],
  devices: [],
};

const meta: Meta<AnalyticsPage> = {
  title: 'Features/Analytics',
  component: AnalyticsPage,
  decorators: [applicationConfig({ providers: [provideRouter([])] })],
  parameters: {
    docs: {
      description: {
        component: [
          'Website analytics (reports.view + server feature analytics): GA4 realtime users,',
          'range totals for today / 7 days / 30 days, traffic sources, top pages, countries and',
          'devices. Staging leaves the analytics feature flag off, so the menu stays hidden.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<AnalyticsPage>;

function withService(useValue: unknown) {
  return {
    template: '<app-analytics-page />',
    moduleMetadata: {
      providers: [{ provide: AnalyticsService, useValue }],
    },
  };
}

/** A populated week of GA4 data. */
export const Default: Story = {
  render: () => withService({ overview: () => of(OVERVIEW) }),
};

/** First paint: stat-card skeletons and detail placeholders. */
export const Loading: Story = {
  render: () => withService({ overview: () => NEVER }),
};

/** A valid range with no recorded traffic yet. */
export const Empty: Story = {
  render: () => withService({ overview: () => of(EMPTY) }),
};

/** GA4 or the server proxy failed; the error block retries the request. */
export const LoadError: Story = {
  render: () =>
    withService({
      overview: () => throwError(() => new Error('network')),
    }),
};
