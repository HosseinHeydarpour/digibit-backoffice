import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@core/services/auth';
import { NOTIFICATION_SOUND } from '@core/services/notification-sound.token';
import { environment } from '@env/environment';
import { of } from 'rxjs';

import { ChatRealtime } from './chat-realtime';

describe('ChatRealtime', () => {
  let service: ChatRealtime;
  let http: HttpTestingController;
  let authenticated: ReturnType<typeof signal<boolean>>;
  let permissions: ReturnType<typeof signal<readonly string[]>>;

  beforeEach(() => {
    authenticated = signal(false);
    permissions = signal<readonly string[]>([]);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: authenticated,
            permissions,
            refresh: vi.fn(() => of(undefined)),
          },
        },
        { provide: NOTIFICATION_SOUND, useValue: vi.fn() },
      ],
    });

    service = TestBed.inject(ChatRealtime);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('refreshes unread count and keeps the previous value on failure', () => {
    service.refreshUnread();
    http.expectOne(`${environment.API_BASE_URL}/chat/unread-count`).flush({ count: 5 });
    expect(service.unread()).toBe(5);

    service.refreshUnread();
    http
      .expectOne(`${environment.API_BASE_URL}/chat/unread-count`)
      .flush({ error: { code: 'BOOM' } }, { status: 400, statusText: 'Bad Request' });
    expect(service.unread()).toBe(5);
  });

  it('reads both admin and storefront presence', () => {
    service.refreshPresence();
    http
      .expectOne(`${environment.API_BASE_URL}/chat/presence`)
      .flush({ isOnline: true, storefrontOnline: true });

    expect(service.selfOnline()).toBe(true);
    expect(service.storefrontOnline()).toBe(true);
  });

  it('toggles presence once while the request is in flight', () => {
    service.setPresence(true);
    expect(service.presencePending()).toBe(true);

    service.setPresence(false);
    const request = http.expectOne(`${environment.API_BASE_URL}/chat/presence`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ isOnline: true });
    request.flush({ isOnline: true, storefrontOnline: true });

    expect(service.presencePending()).toBe(false);
    expect(service.selfOnline()).toBe(true);
    expect(service.storefrontOnline()).toBe(true);
    http.expectNone(`${environment.API_BASE_URL}/chat/presence`);
  });

  it('bumps the conversation version for live list refreshes', () => {
    const before = service.conversationsVersion();
    service.bumpConversations();
    expect(service.conversationsVersion()).toBe(before + 1);
  });
});
