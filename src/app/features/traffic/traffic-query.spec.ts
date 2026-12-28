import { convertToParamMap } from '@angular/router';

import {
  DEFAULT_TRAFFIC_QUERY,
  trafficQueryEqual,
  trafficQueryFromParams,
  trafficQueryToRouterParams,
} from './traffic-query';

describe('traffic query URL state', () => {
  it('reads valid params and trims filters', () => {
    const query = trafficQueryFromParams(
      convertToParamMap({
        range: '30d',
        source: ' torob ',
        device: 'mobile',
        browser: 'Chrome',
        page: '2',
        pageSize: '10',
      }),
    );

    expect(query).toEqual({
      range: '30d',
      source: 'torob',
      device: 'mobile',
      browser: 'Chrome',
      page: 2,
      pageSize: 10,
    });
  });

  it('falls back to defaults for invalid or missing values', () => {
    expect(trafficQueryFromParams(convertToParamMap({}))).toEqual(DEFAULT_TRAFFIC_QUERY);
    expect(
      trafficQueryFromParams(
        convertToParamMap({
          range: 'year',
          page: '0',
          pageSize: '99',
        }),
      ),
    ).toEqual(DEFAULT_TRAFFIC_QUERY);
    expect(trafficQueryFromParams(convertToParamMap({ page: 'abc' })).page).toBe(1);
    expect(trafficQueryFromParams(convertToParamMap({ page: '2.5' })).page).toBe(1);
  });

  it('serialises only non-default values and compares by value', () => {
    expect(trafficQueryToRouterParams(DEFAULT_TRAFFIC_QUERY)).toEqual({
      range: null,
      source: null,
      device: null,
      browser: null,
      page: null,
      pageSize: null,
    });
    expect(
      trafficQueryToRouterParams({
        range: 'today',
        source: 'torob',
        device: '',
        browser: 'Chrome',
        page: 3,
        pageSize: 50,
      }),
    ).toEqual({
      range: 'today',
      source: 'torob',
      device: null,
      browser: 'Chrome',
      page: '3',
      pageSize: '50',
    });
    expect(
      trafficQueryEqual(DEFAULT_TRAFFIC_QUERY, {
        ...DEFAULT_TRAFFIC_QUERY,
        range: 'today',
      }),
    ).toBe(false);
  });
});
