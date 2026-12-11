import { convertToParamMap } from '@angular/router';

import {
  DEFAULT_PAGE_SIZE,
  EMPTY_STATE,
  dateRangeInvalid,
  firstRow,
  hasActiveFilters,
  isPageSize,
  pageWindow,
  stateEqual,
  stateFromParams,
  stateToQuery,
  stateToQueryParams,
  totalPages,
} from './payment-paging';

describe('payment-paging (BO-102)', () => {
  it('reads a complete, valid state from the URL', () => {
    const state = stateFromParams(
      convertToParamMap({
        status: 'RefundPending',
        code: '-50',
        from: '2026-11-01',
        to: '2026-11-10',
        query: ' DB-1405 ',
        page: '3',
        size: '50',
      }),
    );

    expect(state).toEqual({
      status: 'RefundPending',
      code: '-50',
      from: '2026-11-01',
      to: '2026-11-10',
      query: 'DB-1405',
      page: 3,
      size: 50,
    });
  });

  it('falls back on an unknown status, bad dates, a non-numeric code and bad paging', () => {
    const state = stateFromParams(
      convertToParamMap({
        status: 'verified',
        code: '12x',
        from: '2026-13-01',
        to: 'yesterday',
        page: '0',
        size: '15',
      }),
    );

    expect(state).toEqual(EMPTY_STATE);
  });

  it('accepts a negative gateway code but not a decimal', () => {
    expect(stateFromParams(convertToParamMap({ code: '-54' })).code).toBe('-54');
    expect(stateFromParams(convertToParamMap({ code: '-5.4' })).code).toBe('');
  });

  it('keeps unknown keys out of the state and defaults size to 20', () => {
    const state = stateFromParams(convertToParamMap({ sort: 'total', page: '2' }));

    expect(state.size).toBe(DEFAULT_PAGE_SIZE);
    expect(state.page).toBe(2);
    expect('sort' in state).toBe(false);
  });

  it('converts the Gregorian day range to inclusive UTC millis', () => {
    const query = stateToQuery({
      ...EMPTY_STATE,
      from: '2026-11-01',
      to: '2026-11-10',
    });

    expect(query.from).toBe(new Date('2026-11-01T00:00:00').getTime());
    expect(query.to).toBe(new Date('2026-11-10T23:59:59.999').getTime());
  });

  it('sends neither bound when the range is inverted', () => {
    const state = { ...EMPTY_STATE, from: '2026-11-10', to: '2026-11-01' };

    expect(dateRangeInvalid(state)).toBe(true);
    expect(stateToQuery(state).from).toBeUndefined();
    expect(stateToQuery(state).to).toBeUndefined();
  });

  it('writes only non-default keys back to the URL', () => {
    expect(stateToQueryParams(EMPTY_STATE)).toEqual({});

    expect(
      stateToQueryParams({
        ...EMPTY_STATE,
        status: 'Failed',
        code: '-50',
        from: '2026-11-01',
        query: 'DB',
        page: 2,
        size: 10,
      }),
    ).toEqual({
      status: 'Failed',
      code: '-50',
      from: '2026-11-01',
      query: 'DB',
      page: '2',
      size: '10',
    });
  });

  it('compares every field and detects an active filter', () => {
    expect(stateEqual(EMPTY_STATE, { ...EMPTY_STATE })).toBe(true);
    expect(stateEqual(EMPTY_STATE, { ...EMPTY_STATE, page: 2 })).toBe(false);
    expect(hasActiveFilters(EMPTY_STATE)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_STATE, code: '-50' })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_STATE, query: 'x' })).toBe(true);
  });

  it('only accepts the closed page-size set', () => {
    expect(isPageSize(10)).toBe(true);
    expect(isPageSize(20)).toBe(true);
    expect(isPageSize(50)).toBe(true);
    expect(isPageSize(15)).toBe(false);
    expect(isPageSize(null)).toBe(false);
  });

  it('computes total pages and the first row offset', () => {
    expect(totalPages(0, 20)).toBe(1);
    expect(totalPages(41, 20)).toBe(3);
    expect(firstRow(1, 20)).toBe(0);
    expect(firstRow(3, 20)).toBe(40);
  });

  it('shows every page up to seven and a compact window above that', () => {
    expect(pageWindow(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pageWindow(1, 10)).toEqual([1, 2, null, 10]);
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(10, 10)).toEqual([1, null, 9, 10]);
  });
});
