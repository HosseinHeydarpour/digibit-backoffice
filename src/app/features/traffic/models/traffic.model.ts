/** Ranges supported by the first-party traffic endpoints. */
export type TrafficRange = 'today' | '7d' | '30d';

/** Page-size choices offered by the visitors table; matches the API cap of 100. */
export type TrafficPageSize = 10 | 25 | 50;

/** KPI totals for one Tehran-calendar range. */
export interface TrafficTotals {
  readonly sessions: number;
  readonly visitors: number;
  readonly pageViews: number;
  readonly avgPagesPerSession: number;
}

/** One entry source with its sessions and distinct visitors. */
export interface TrafficSourceRow {
  readonly source: string;
  readonly sessions: number;
  readonly visitors: number;
}

/** One device category with its session count. */
export interface TrafficDeviceRow {
  readonly deviceType: string;
  readonly sessions: number;
}

/** One browser family with its session count. */
export interface TrafficBrowserRow {
  readonly browser: string;
  readonly sessions: number;
}

/** One page path with its page-view count. */
export interface TrafficPageRow {
  readonly path: string;
  readonly pageType: string;
  readonly pageViews: number;
}

/** One viewed product; `name` is null when the product was deleted or missing. */
export interface TrafficProductRow {
  readonly productId: string;
  readonly path: string;
  readonly name: string | null;
  readonly pageViews: number;
  readonly sessions: number;
}

/** Aggregate response of `GET /analytics/traffic/overview`. Dates are UTC milliseconds. */
export interface TrafficOverview {
  readonly range: TrafficRange;
  readonly generatedAt: number;
  readonly totals: TrafficTotals;
  readonly sources: readonly TrafficSourceRow[];
  readonly devices: readonly TrafficDeviceRow[];
  readonly browsers: readonly TrafficBrowserRow[];
  readonly topPages: readonly TrafficPageRow[];
  readonly topProducts: readonly TrafficProductRow[];
}

/** One session row in the visitors table; full user agent and referrer URL stay in the detail view. */
export interface TrafficSessionRow {
  readonly id: string;
  readonly visitorId: string;
  readonly startedAt: number;
  readonly lastSeenAt: number;
  readonly entryPath: string;
  readonly exitPath: string | null;
  readonly source: string;
  readonly referrerHost: string | null;
  readonly ipAddress: string;
  readonly deviceType: string;
  readonly browser: string;
  readonly os: string;
  readonly pageViewCount: number;
  readonly userId: string | null;
}

/** One page view on the session timeline; `durationMs` is null for the last page. */
export interface TrafficSessionPageView {
  readonly occurredAt: number;
  readonly path: string;
  readonly pageType: string;
  readonly productId: string | null;
  readonly productName: string | null;
  readonly variantId: string | null;
  readonly categorySlug: string | null;
  readonly searchQuery: string | null;
  readonly statusCode: number;
  readonly durationMs: number | null;
}

/** Complete session detail with the full attribution fields and ordered timeline. */
export interface TrafficSessionDetail extends TrafficSessionRow {
  readonly medium: string | null;
  readonly campaign: string | null;
  readonly referrerUrl: string | null;
  readonly userAgent: string;
  readonly deviceModel: string | null;
  readonly browserVersion: string | null;
  readonly category: string | null;
  readonly pageViews: readonly TrafficSessionPageView[];
}

/** Query accepted by `TrafficService.sessions`; empty filters are omitted on the wire. */
export interface TrafficSessionsQuery {
  readonly range: TrafficRange;
  readonly source?: string;
  readonly device?: string;
  readonly browser?: string;
  readonly page?: number;
  readonly pageSize?: number;
}

/** URL-backed state of the visitors page. */
export interface TrafficQueryState {
  readonly range: TrafficRange;
  readonly source: string;
  readonly device: string;
  readonly browser: string;
  readonly page: number;
  readonly pageSize: TrafficPageSize;
}
