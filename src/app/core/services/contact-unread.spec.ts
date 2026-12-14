import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NOTIFICATION_SOUND } from '@core/services/notification-sound.token';
import { environment } from '@env/environment';

import { ContactUnread } from './contact-unread';

const sound = vi.fn();

describe('ContactUnread', () => {
  let service: ContactUnread;
  let http: HttpTestingController;

  beforeEach(() => {
    sound.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NOTIFICATION_SOUND, useValue: sound },
      ],
    });

    service = TestBed.inject(ContactUnread);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the unread count on construction and after a refresh', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 3 } });

    expect(service.count()).toBe(3);

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 0 } });

    expect(service.count()).toBe(0);
  });

  it('keeps the last number when the poll fails', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 2 } });

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ error: { code: 'BOOM' } }, { status: 500, statusText: 'Server Error' });

    expect(service.count()).toBe(2);
  });

  it('rings only when the unread count grows', () => {
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 3 } });
    expect(sound).not.toHaveBeenCalled();

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 5 } });
    expect(sound).toHaveBeenCalledTimes(1);

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 2 } });
    expect(sound).toHaveBeenCalledTimes(1);

    service.refresh();
    http
      .expectOne(`${environment.API_BASE_URL}/contact-messages/unread-count`)
      .flush({ data: { count: 3 } });
    expect(sound).toHaveBeenCalledTimes(2);
  });
});
