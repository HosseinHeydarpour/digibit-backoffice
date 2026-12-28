import { HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type { Page } from '@shared/models';
import { map, type Observable } from 'rxjs';

import type {
  TrafficOverview,
  TrafficRange,
  TrafficSessionDetail,
  TrafficSessionPageView,
  TrafficSessionRow,
  TrafficSessionsQuery,
} from '../models/traffic.model';

const TRAFFIC_PATH = '/analytics/traffic';

type DateValue = string | number;

interface TrafficOverviewRaw extends Omit<TrafficOverview, 'generatedAt'> {
  readonly generatedAt: DateValue;
}

interface TrafficSessionRowRaw extends Omit<TrafficSessionRow, 'startedAt' | 'lastSeenAt'> {
  readonly startedAt: DateValue;
  readonly lastSeenAt: DateValue;
}

interface TrafficSessionPageViewRaw extends Omit<TrafficSessionPageView, 'occurredAt'> {
  readonly occurredAt: DateValue;
}

interface TrafficSessionDetailRaw extends Omit<
  TrafficSessionDetail,
  'startedAt' | 'lastSeenAt' | 'pageViews'
> {
  readonly startedAt: DateValue;
  readonly lastSeenAt: DateValue;
  readonly pageViews: readonly TrafficSessionPageViewRaw[];
}

interface TrafficPageRaw<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

/** A backend timestamp (ISO string) or number → epoch milliseconds. */
function millis(value: DateValue): number {
  return typeof value === 'number' ? value : Date.parse(value) || 0;
}

/**
 * Builds the query string for the sessions list: `range` is always sent, filters
 * and paging are trimmed and dropped when empty or non-positive.
 */
export function buildTrafficSessionsParams(query: TrafficSessionsQuery): HttpParams {
  let params = new HttpParams().set('range', query.range);

  const setText = (key: string, value: string | undefined): void => {
    const text = value?.trim();
    if (text) {
      params = params.set(key, text);
    }
  };

  setText('source', query.source);
  setText('device', query.device);
  setText('browser', query.browser);

  if (query.page !== undefined && Number.isFinite(query.page) && query.page > 0) {
    params = params.set('page', String(Math.floor(query.page)));
  }

  if (query.pageSize !== undefined && Number.isFinite(query.pageSize) && query.pageSize > 0) {
    params = params.set('pageSize', String(Math.floor(query.pageSize)));
  }

  return params;
}

/** Normalises the overview dates to UTC milliseconds. */
export function mapTrafficOverview(raw: TrafficOverviewRaw): TrafficOverview {
  return { ...raw, generatedAt: millis(raw.generatedAt) };
}

/** Normalises one session-list row's dates to UTC milliseconds. */
export function mapTrafficSessionRow(raw: TrafficSessionRowRaw): TrafficSessionRow {
  return {
    ...raw,
    startedAt: millis(raw.startedAt),
    lastSeenAt: millis(raw.lastSeenAt),
  };
}

/** Normalises a session detail and its timeline dates to UTC milliseconds. */
export function mapTrafficSessionDetail(raw: TrafficSessionDetailRaw): TrafficSessionDetail {
  return {
    ...raw,
    startedAt: millis(raw.startedAt),
    lastSeenAt: millis(raw.lastSeenAt),
    pageViews: raw.pageViews.map((view) => ({
      ...view,
      occurredAt: millis(view.occurredAt),
    })),
  };
}

/**
 * Reads the first-party visitor tracking endpoints. It turns the API's ISO
 * timestamps into UTC milliseconds so pages and display helpers work with the
 * same number-based dates used across the panel.
 */
@Injectable({ providedIn: 'root' })
export class TrafficService {
  private readonly api = inject(ApiService);

  /** Aggregate KPIs, sources, devices, pages and products for a Tehran calendar range. */
  overview(range: TrafficRange): Observable<TrafficOverview> {
    return this.api
      .get<TrafficOverviewRaw>(`${TRAFFIC_PATH}/overview`, { range })
      .pipe(map(mapTrafficOverview));
  }

  /** One page of newest-first sessions with optional source/device/browser filters. */
  sessions(query: TrafficSessionsQuery): Observable<Page<TrafficSessionRow>> {
    return this.api
      .get<TrafficPageRaw<TrafficSessionRowRaw>>(
        `${TRAFFIC_PATH}/sessions`,
        buildTrafficSessionsParams(query),
      )
      .pipe(
        map((page) => ({
          items: page.items.map(mapTrafficSessionRow),
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
        })),
      );
  }

  /** Full session metadata and page timeline, or a 404 error when the id is unknown. */
  session(id: string): Observable<TrafficSessionDetail> {
    return this.api
      .get<TrafficSessionDetailRaw>(`${TRAFFIC_PATH}/sessions/${encodeURIComponent(id)}`)
      .pipe(map(mapTrafficSessionDetail));
  }
}
