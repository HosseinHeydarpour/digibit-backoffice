import type { ParamMap } from '@angular/router';

import type { TrafficPageSize, TrafficQueryState, TrafficRange } from './models/traffic.model';

/** Allowed page sizes for the sessions table. */
export const TRAFFIC_PAGE_SIZES: readonly TrafficPageSize[] = [10, 25, 50];

/** Default URL state of the visitors page when query params are absent or invalid. */
export const DEFAULT_TRAFFIC_QUERY: TrafficQueryState = {
  range: '7d',
  source: '',
  device: '',
  browser: '',
  page: 1,
  pageSize: 25,
};

const RANGES: readonly TrafficRange[] = ['today', '7d', '30d'];

function isTrafficRange(value: string | null): value is TrafficRange {
  return value !== null && RANGES.includes(value as TrafficRange);
}

function isTrafficPageSize(value: number): value is TrafficPageSize {
  return TRAFFIC_PAGE_SIZES.includes(value as TrafficPageSize);
}

function positiveInt(value: string | null, fallback: number): number {
  if (value === null || !/^\d+$/.test(value.trim())) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/** Reads the page state from a router param map, ignoring invalid values. */
export function trafficQueryFromParams(params: ParamMap): TrafficQueryState {
  const rangeParam = params.get('range');
  const requestedSize = positiveInt(params.get('pageSize'), DEFAULT_TRAFFIC_QUERY.pageSize);

  return {
    range: isTrafficRange(rangeParam) ? rangeParam : DEFAULT_TRAFFIC_QUERY.range,
    source: (params.get('source') ?? '').trim(),
    device: (params.get('device') ?? '').trim(),
    browser: (params.get('browser') ?? '').trim(),
    page: positiveInt(params.get('page'), DEFAULT_TRAFFIC_QUERY.page),
    pageSize: isTrafficPageSize(requestedSize) ? requestedSize : DEFAULT_TRAFFIC_QUERY.pageSize,
  };
}

/** Value comparison so the page only refetches when a param really changed. */
export function trafficQueryEqual(a: TrafficQueryState, b: TrafficQueryState): boolean {
  return (
    a.range === b.range &&
    a.source === b.source &&
    a.device === b.device &&
    a.browser === b.browser &&
    a.page === b.page &&
    a.pageSize === b.pageSize
  );
}

/**
 * Serialises the query for `router.navigate`; defaults are omitted so the URL
 * stays short and a cleared filter disappears instead of lingering as empty.
 */
export function trafficQueryToRouterParams(
  query: TrafficQueryState,
): Record<string, string | null> {
  return {
    range: query.range === DEFAULT_TRAFFIC_QUERY.range ? null : query.range,
    source: query.source || null,
    device: query.device || null,
    browser: query.browser || null,
    page: query.page > 1 ? String(query.page) : null,
    pageSize: query.pageSize === DEFAULT_TRAFFIC_QUERY.pageSize ? null : String(query.pageSize),
  };
}
