import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NOTIFICATION_SOUND } from '@core/services/notification-sound.token';
import { environment } from '@env/environment';

import { TicketUnread } from './ticket-unread';

const sound = vi.fn();

describe('TicketUnread (BO-O06)', () => {
  let service: TicketUnread;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    sound.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NOTIFICATION_SOUND, useValue: sound },
      ],
    });

    service = TestBed.inject(TicketUnread);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('reads the count on construction and after a refresh', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 4 } });

    expect(service.count()).toBe(4);

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 0 } });

    expect(service.count()).toBe(0);
  });

  it('keeps the last number when the poll fails', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 2 } });

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ error: { code: 'BOOM' } }, { status: 500, statusText: 'Server Error' });

    expect(service.count()).toBe(2);
  });

  it('polls while visible and pauses in a hidden tab', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 1 } });

    vi.advanceTimersByTime(10_000);
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 2 } });

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    vi.advanceTimersByTime(30_000);
    http.expectNone(`${environment.API_BASE_URL}/tickets/unread-count`);

    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 3 } });

    expect(service.count()).toBe(3);
  });

  it('rings only when the unread count grows', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 1 } });
    expect(sound).not.toHaveBeenCalled();

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 4 } });
    expect(sound).toHaveBeenCalledTimes(1);

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/tickets/unread-count`)
      .flush({ data: { count: 0 } });
    expect(sound).toHaveBeenCalledTimes(1);
  });
});
