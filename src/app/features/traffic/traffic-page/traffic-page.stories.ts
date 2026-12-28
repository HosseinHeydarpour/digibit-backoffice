import { provideRouter } from '@angular/router';
import type { Page } from '@shared/models';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, of, throwError } from 'rxjs';

import type { TrafficOverview, TrafficSessionRow } from '../models/traffic.model';
import { TrafficService } from '../services/traffic.service';

import { TrafficPage } from './traffic-page';

const OVERVIEW: TrafficOverview = {
  range: '7d',
  generatedAt: Date.UTC(2026, 11, 28, 10, 0),
  totals: { sessions: 120, visitors: 96, pageViews: 430, avgPagesPerSession: 3.58 },
  sources: [
    { source: 'torob', sessions: 48, visitors: 40 },
    { source: 'google_organic', sessions: 30, visitors: 26 },
    { source: 'direct', sessions: 22, visitors: 18 },
    { source: 'referral', sessions: 12, visitors: 10 },
    { source: 'google_ads', sessions: 8, visitors: 8 },
  ],
  devices: [
    { deviceType: 'mobile', sessions: 84 },
    { deviceType: 'desktop', sessions: 28 },
    { deviceType: 'tablet', sessions: 8 },
  ],
  browsers: [
    { browser: 'Chrome', sessions: 76 },
    { browser: 'Safari', sessions: 27 },
    { browser: 'Firefox', sessions: 11 },
    { browser: 'Edge', sessions: 6 },
  ],
  topPages: [
    { path: '/', pageType: 'home', pageViews: 96 },
    { path: '/product/galaxy-s24', pageType: 'product', pageViews: 54 },
    { path: '/category/mobile', pageType: 'category', pageViews: 41 },
    { path: '/products', pageType: 'product_list', pageViews: 32 },
  ],
  topProducts: [
    {
      productId: 'p-1',
      path: '/product/galaxy-s24',
      name: 'گوشی سامسونگ گلکسی S24',
      pageViews: 54,
      sessions: 41,
    },
    {
      productId: 'p-2',
      path: '/product/airpods-pro',
      name: 'هدفون ایرپاد پرو',
      pageViews: 33,
      sessions: 28,
    },
    {
      productId: 'p-3',
      path: '/product/old-model',
      name: null,
      pageViews: 9,
      sessions: 8,
    },
  ],
};

const ROWS: readonly TrafficSessionRow[] = [
  {
    id: 's-1',
    visitorId: 'v-1',
    startedAt: Date.UTC(2026, 11, 28, 10, 0),
    lastSeenAt: Date.UTC(2026, 11, 28, 10, 6),
    entryPath: '/',
    exitPath: '/product/galaxy-s24',
    source: 'torob',
    referrerHost: 'torob.com',
    ipAddress: '203.0.113.9',
    deviceType: 'mobile',
    browser: 'Chrome',
    os: 'Android',
    pageViewCount: 4,
    userId: null,
  },
  {
    id: 's-2',
    visitorId: 'v-2',
    startedAt: Date.UTC(2026, 11, 28, 9, 40),
    lastSeenAt: Date.UTC(2026, 11, 28, 9, 45),
    entryPath: '/products',
    exitPath: '/cart',
    source: 'google_organic',
    referrerHost: 'google.com',
    ipAddress: '198.51.100.4',
    deviceType: 'desktop',
    browser: 'Firefox',
    os: 'Windows',
    pageViewCount: 3,
    userId: 'u-1',
  },
  {
    id: 's-3',
    visitorId: 'v-3',
    startedAt: Date.UTC(2026, 11, 28, 9, 10),
    lastSeenAt: Date.UTC(2026, 11, 28, 9, 12),
    entryPath: '/',
    exitPath: '/',
    source: 'referral',
    referrerHost: 'example.com',
    ipAddress: '203.0.113.25',
    deviceType: 'tablet',
    browser: 'Safari',
    os: 'iOS',
    pageViewCount: 1,
    userId: null,
  },
];

const PAGE: Page<TrafficSessionRow> = {
  items: [...ROWS],
  total: 3,
  page: 1,
  pageSize: 25,
};

const EMPTY_OVERVIEW: TrafficOverview = {
  range: 'today',
  generatedAt: Date.UTC(2026, 11, 28, 10, 0),
  totals: { sessions: 0, visitors: 0, pageViews: 0, avgPagesPerSession: 0 },
  sources: [],
  devices: [],
  browsers: [],
  topPages: [],
  topProducts: [],
};

const EMPTY_PAGE: Page<TrafficSessionRow> = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 25,
};

const meta: Meta<TrafficPage> = {
  title: 'Features/Traffic/Visitors',
  component: TrafficPage,
  tags: ['autodocs'],
  decorators: [applicationConfig({ providers: [provideRouter([])] })],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: [
          'First-party visitors page (reports.view): range totals, entry sources, devices,',
          'browsers, top pages and products, plus the newest sessions with URL-backed paging',
          'and filters. Data comes from the local tracking tables, so no analytics feature',
          'flag hides it on staging.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<TrafficPage>;

function withService(useValue: unknown) {
  return {
    template: '<app-traffic-page />',
    moduleMetadata: {
      providers: [{ provide: TrafficService, useValue }],
    },
  };
}

/** A populated week of first-party traffic. */
export const Default: Story = {
  render: () =>
    withService({
      overview: () => of(OVERVIEW),
      sessions: () => of(PAGE),
    }),
};

/** First paint: summary skeletons and the sessions placeholder. */
export const Loading: Story = {
  render: () =>
    withService({
      overview: () => NEVER,
      sessions: () => NEVER,
    }),
};

/** A valid range with no recorded visits yet. */
export const Empty: Story = {
  render: () =>
    withService({
      overview: () => of(EMPTY_OVERVIEW),
      sessions: () => of(EMPTY_PAGE),
    }),
};

/** A filtered session list with no matching rows. */
export const FilteredEmpty: Story = {
  render: () =>
    withService({
      overview: () => of(OVERVIEW),
      sessions: () => of(EMPTY_PAGE),
    }),
};

/** The overview request failed; the error block retries it. */
export const LoadError: Story = {
  render: () =>
    withService({
      overview: () => throwError(() => new Error('network')),
      sessions: () => throwError(() => new Error('network')),
    }),
};
