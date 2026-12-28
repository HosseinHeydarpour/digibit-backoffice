import { provideRouter } from '@angular/router';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';

import type { TrafficSessionDetail } from '../models/traffic.model';

import { SessionDetail } from './session-detail';
import { TRAFFIC_SESSION_DETAIL_ERROR } from './session-detail.resolver';

const SESSION: TrafficSessionDetail = {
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
  pageViewCount: 3,
  userId: null,
  medium: 'referral',
  campaign: 'winter',
  referrerUrl: 'https://torob.com/p/1',
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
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
      durationMs: 42_000,
    },
    {
      occurredAt: Date.UTC(2026, 11, 28, 10, 0, 42),
      path: '/product/galaxy-s24',
      pageType: 'product',
      productId: 'p-1',
      productName: 'گوشی سامسونگ گلکسی S24',
      variantId: null,
      categorySlug: 'mobile',
      searchQuery: null,
      statusCode: 200,
      durationMs: 120_000,
    },
    {
      occurredAt: Date.UTC(2026, 11, 28, 10, 2, 42),
      path: '/cart',
      pageType: 'cart',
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

const meta: Meta<SessionDetail> = {
  title: 'Features/Traffic/Session detail',
  component: SessionDetail,
  tags: ['autodocs'],
  decorators: [applicationConfig({ providers: [provideRouter([])] })],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: [
          'Session detail page (/traffic/:id): the full visitor profile (IP, device, browser,',
          'OS, source, referrer, user-agent) and the ordered page timeline with product names',
          'and time spent before the next page. A 404 never reaches this component.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<SessionDetail>;

/** A complete visit from Torob with one product page in the timeline. */
export const Default: Story = {
  args: { detail: { session: SESSION } },
};

/** A direct session without products or optional attribution fields. */
export const WithoutProduct: Story = {
  args: {
    detail: {
      session: {
        ...SESSION,
        id: 's-2',
        source: 'direct',
        medium: null,
        campaign: null,
        referrerUrl: null,
        referrerHost: null,
        deviceType: 'desktop',
        deviceModel: null,
        browser: 'Firefox',
        browserVersion: '122',
        os: 'Windows',
        category: null,
        userId: 'u-1',
        pageViewCount: 1,
        exitPath: '/',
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
      },
    },
  },
};

/** The detail request failed; «تلاش دوباره» re-runs the resolver. */
export const LoadError: Story = {
  args: { detail: { error: TRAFFIC_SESSION_DETAIL_ERROR } },
};
