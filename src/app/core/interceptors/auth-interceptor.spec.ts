import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@core/services/auth';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';

import { authInterceptor } from './auth-interceptor';

class FakeAuthService {
  refreshes = 0;
  expired = 0;
  refreshResult: () => Observable<void> = () => of(undefined);

  refresh(): Observable<void> {
    this.refreshes++;
    return this.refreshResult();
  }

  expireSession(): void {
    this.expired++;
  }
}

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: FakeAuthService;

  beforeEach(() => {
    auth = new FakeAuthService();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });

    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends cookies and the requested-with header without a bearer token', async () => {
    const promise = firstValueFrom(client.get('/api/v1/products'));
    const call = http.expectOne('/api/v1/products');

    expect(call.request.withCredentials).toBe(true);
    expect(call.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(call.request.headers.has('Authorization')).toBe(false);

    call.flush({ data: [] });
    await promise;
  });

  it('refreshes once on 401 and retries the request with credentials', async () => {
    const promise = firstValueFrom(client.get('/api/v1/products'));
    http.expectOne('/api/v1/products').flush({}, { status: 401, statusText: 'Unauthorized' });

    const retry = http.expectOne('/api/v1/products');
    expect(retry.request.withCredentials).toBe(true);
    expect(retry.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    retry.flush({ data: 'ok' });

    await expect(promise).resolves.toEqual({ data: 'ok' });
    expect(auth.refreshes).toBe(1);
    expect(auth.expired).toBe(0);
  });

  it('expires the session when the refresh fails', async () => {
    auth.refreshResult = () => throwError(() => new Error('refresh failed'));

    const promise = firstValueFrom(client.get('/api/v1/products'));
    http.expectOne('/api/v1/products').flush({}, { status: 401, statusText: 'Unauthorized' });

    await expect(promise).rejects.toThrow('refresh failed');
    expect(auth.refreshes).toBe(1);
    expect(auth.expired).toBe(1);
  });

  it('does not refresh a rejected login', async () => {
    const promise = firstValueFrom(client.post('/api/v1/auth/admin/login', {}));
    http
      .expectOne('/api/v1/auth/admin/login')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    await expect(promise).rejects.toBeTruthy();
    expect(auth.refreshes).toBe(0);
    expect(auth.expired).toBe(0);
  });
});
