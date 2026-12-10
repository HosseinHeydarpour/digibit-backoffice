import { convertToParamMap } from '@angular/router';

import {
  blogStateEqual,
  blogStateFromParams,
  blogStateToQuery,
  blogStateToQueryParams,
} from './blog-list-state';

describe('blog list state (BO-L09)', () => {
  it('reads a full URL', () => {
    const state = blogStateFromParams(
      convertToParamMap({
        q: ' لپ‌تاپ ',
        status: 'scheduled',
        category: 'c1',
        page: '3',
        size: '20',
      }),
    );

    expect(state).toEqual({
      query: 'لپ‌تاپ',
      status: 'scheduled',
      categoryId: 'c1',
      page: 3,
      size: 20,
    });
  });

  it('falls back on invalid values instead of sending them', () => {
    const state = blogStateFromParams(
      convertToParamMap({ status: 'deleted', page: '0', size: '25' }),
    );

    expect(state.status).toBe('');
    expect(state.page).toBe(1);
    expect(state.size).toBe(10);
  });

  it('maps the URL names to the API names and drops empty filters', () => {
    const state = blogStateFromParams(convertToParamMap({ q: '', page: '2' }));

    expect(blogStateToQuery(state)).toEqual({
      q: undefined,
      status: undefined,
      categoryId: undefined,
      page: 2,
      pageSize: 10,
    });
  });

  it('keeps a clean list free of default query params', () => {
    const state = blogStateFromParams(convertToParamMap({}));

    expect(blogStateToQueryParams(state)).toEqual({
      q: null,
      status: null,
      category: null,
      page: null,
      size: null,
    });
  });

  it('compares by every field', () => {
    const a = blogStateFromParams(convertToParamMap({ page: '2' }));
    const b = blogStateFromParams(convertToParamMap({ page: '2', status: 'draft' }));

    expect(blogStateEqual(a, a)).toBe(true);
    expect(blogStateEqual(a, b)).toBe(false);
  });
});
