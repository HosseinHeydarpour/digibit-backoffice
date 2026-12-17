import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RedirectCommand,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { ApiError } from '@shared/models';
import { of, throwError } from 'rxjs';

import { ChatService } from '../services/chat.service';

import { CHAT_THREAD_ERROR, chatThreadResolver } from './chat-thread.resolver';

const DETAIL = {
  conversation: {
    id: 'c1',
    customerId: null,
    hasUnreadByAdmin: false,
    createdAt: '2026-12-17T09:00:00Z',
    lastMessageAt: '2026-12-17T10:00:00Z',
  },
  customer: null,
  messages: [],
  nextBefore: null,
};

describe('chatThreadResolver', () => {
  let get: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    get = vi.fn(() => of(DETAIL));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ChatService, useValue: { get } }],
    });
  });

  const route = {
    paramMap: convertToParamMap({ id: 'c1' }),
  } as unknown as ActivatedRouteSnapshot;

  it('returns the loaded conversation', async () => {
    const result = await TestBed.runInInjectionContext(() =>
      chatThreadResolver(route, {} as never),
    );

    expect(get).toHaveBeenCalledWith('c1');
    expect(result).toEqual({ detail: DETAIL });
  });

  it('redirects a missing conversation to 404', async () => {
    get.mockReturnValue(throwError(() => new ApiError('NOT_FOUND', 'missing', 404)));

    const result = await TestBed.runInInjectionContext(() =>
      chatThreadResolver(route, {} as never),
    );

    expect(result).toBeInstanceOf(RedirectCommand);
  });

  it('returns a retryable error for any other failure', async () => {
    get.mockReturnValue(throwError(() => new Error('offline')));

    const result = await TestBed.runInInjectionContext(() =>
      chatThreadResolver(route, {} as never),
    );

    expect(result).toEqual({ error: CHAT_THREAD_ERROR });
  });
});
