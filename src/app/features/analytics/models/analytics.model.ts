export type AnalyticsRange = 'today' | '7d' | '30d';

export interface AnalyticsTotals {
  readonly activeUsers: number;
  readonly sessions: number;
  readonly pageViews: number;
  readonly engagementRate: number;
}

export interface AnalyticsSource {
  readonly source: string;
  readonly sessions: number;
  readonly users: number;
}

export interface AnalyticsPageRow {
  readonly path: string;
  readonly pageViews: number;
  readonly users: number;
}

export interface AnalyticsCountry {
  readonly country: string;
  readonly users: number;
}

export interface AnalyticsDevice {
  readonly device: string;
  readonly users: number;
}

export interface AnalyticsOverview {
  readonly range: AnalyticsRange;
  readonly generatedAt: string;
  readonly realtimeActiveUsers: number;
  readonly totals: AnalyticsTotals;
  readonly sources: readonly AnalyticsSource[];
  readonly pages: readonly AnalyticsPageRow[];
  readonly countries: readonly AnalyticsCountry[];
  readonly devices: readonly AnalyticsDevice[];
}
