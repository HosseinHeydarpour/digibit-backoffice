import { convertToParamMap } from '@angular/router';

import {
  CHAT_DEFAULT_STATE,
  chatStateEqual,
  chatStateFromParams,
  chatStateToQueryParams,
} from './chat-list-state';

describe('chat list URL state', () => {
  it('reads defaults from an empty URL', () => {
    expect(chatStateFromParams(convertToParamMap({}))).toEqual(CHAT_DEFAULT_STATE);
  });

  it('reads query, unread and page and falls back on bad page values', () => {
    expect(
      chatStateFromParams(convertToParamMap({ q: '  مریم  ', unread: '1', page: '3' })),
    ).toEqual({
      query: 'مریم',
      unreadOnly: true,
      page: 3,
    });

    expect(chatStateFromParams(convertToParamMap({ page: '-2' })).page).toBe(1);
    expect(chatStateFromParams(convertToParamMap({ page: 'abc' })).page).toBe(1);
  });

  it('removes defaults from the URL and keeps only non-default values', () => {
    expect(chatStateToQueryParams(CHAT_DEFAULT_STATE)).toEqual({
      q: null,
      unread: null,
      page: null,
    });

    expect(chatStateToQueryParams({ query: 'علی', unreadOnly: true, page: 2 })).toEqual({
      q: 'علی',
      unread: '1',
      page: '2',
    });
  });

  it('compares states field by field', () => {
    expect(chatStateEqual(CHAT_DEFAULT_STATE, { ...CHAT_DEFAULT_STATE })).toBe(true);
    expect(chatStateEqual(CHAT_DEFAULT_STATE, { ...CHAT_DEFAULT_STATE, unreadOnly: true })).toBe(
      false,
    );
  });
});
