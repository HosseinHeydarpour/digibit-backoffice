import type { ParamMap } from '@angular/router';

export interface ChatListState {
  readonly query: string;
  readonly unreadOnly: boolean;
  readonly page: number;
}

export const CHAT_DEFAULT_STATE: ChatListState = {
  query: '',
  unreadOnly: false,
  page: 1,
};

/**
 * Reads the inbox state from the URL. Invalid page values fall back to 1 so a
 * stale bookmark cannot request page -3.
 */
export function chatStateFromParams(params: ParamMap): ChatListState {
  const rawPage = Number(params.get('page'));

  return {
    query: (params.get('q') ?? '').trim(),
    unreadOnly: params.get('unread') === '1',
    page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
  };
}

/** Defaults are removed so an unfiltered inbox stays `/chat`. */
export function chatStateToQueryParams(state: ChatListState): Record<string, string | null> {
  return {
    q: state.query.trim() || null,
    unread: state.unreadOnly ? '1' : null,
    page: state.page > 1 ? String(state.page) : null,
  };
}

export function chatStateEqual(a: ChatListState, b: ChatListState): boolean {
  return a.query === b.query && a.unreadOnly === b.unreadOnly && a.page === b.page;
}
